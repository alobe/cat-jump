#!/usr/bin/perl
# Two independent loopback listeners. Only the game listener is handed to cloudflared.
use 5.016;
use strict;
use warnings;
use utf8;
use IO::Select;
use IO::Socket::INET;
use File::Temp qw(tempdir);
use FindBin qw($RealBin);
use POSIX qw(WNOHANG);
use Fcntl qw(:flock);
use Time::HiRes qw(time sleep);
use Digest::SHA;
use MIME::Base64 qw(decode_base64);
use JSON::PP qw(encode_json);

sub read_file {
    my ($name) = @_;
    open my $file, '<:raw', $name or die "无法读取 $name，请先完整解压分享包。\n";
    local $/;
    return scalar <$file>;
}

sub nonce {
    open my $rng, '<:raw', '/dev/urandom' or die "无法生成本机会话编号。\n";
    read($rng, my $bytes, 24) == 24 or die "无法生成本机会话编号。\n";
    return unpack 'H*', $bytes;
}

sub bind_local {
    my $listener = IO::Socket::INET->new(
        LocalAddr => '127.0.0.1', LocalPort => 0, Listen => 96, Proto => 'tcp'
    ) or die "无法启动本地服务，请重新打开分享程序。\n";
    return $listener;
}

# Read a fixed inventory once. No incoming path is ever used as a filename.
sub game_files {
    my %files;
    for my $key (qw(index jump ski)) {
        my $path = $key eq 'index' ? '/' : "/$key/";
        my $file = "web/$key.html";
        my $html = read_file($file);
        # The portable games are self-contained. Gzip avoids sending base64 overhead.
        my $gzip;
        if (open my $zip, '-|', '/usr/bin/gzip', '-c', '-3', $file) {
            local $/;
            $gzip = <$zip>;
            undef $gzip unless close $zip;
        }
        $files{$path} = ['text/html; charset=utf-8', $html, $gzip];
    }
    # Reuse the exact WebPs already embedded in the two portable games.
    # The packer verifies their byte offsets, so the ZIP stores each picture once.
    for (split /\n/, read_file('web/artwork.txt')) {
        my ($name,$game,$start,$size) = /^([a-z-]+) (jump|ski) (\d+) (\d+)$/ or die "图片索引损坏。\n";
        my $bytes = decode_base64(substr($files{"/$game/"}[1], $start, $size));
        die "游戏插图损坏。\n" unless $bytes =~ /^RIFF....WEBP/s;
        $files{"/$name.webp"} = ['image/webp', $bytes];
    }
    return \%files;
}

sub admin_files {
    my ($games) = @_;
    return {
        '' => ['text/html; charset=utf-8', read_file('control.html')],
        'control.js' => ['text/javascript; charset=utf-8', read_file('control.js')],
        'qrcode.js' => ['text/javascript; charset=utf-8', read_file('qrcode.js')],
        'bay.webp' => $games->{'/bay.webp'},
        'cats.webp' => $games->{'/cats.webp'},
    };
}

sub mac_connector {
    die "请把分享包解压到自己的 Mac，再双击「开始分享.command」。\n" unless $^O eq 'darwin';
    my $ver = qx(/usr/bin/sw_vers -productVersion);
    die "此分享包需要 macOS 15 或更高版本。\n" unless $ver =~ /^(\d+)/ && $1 >= 15;
    my $arch = qx(/usr/bin/uname -m);
    chomp $arch;
    my %hashes = (
        'arm64'  => 'fc141a98e7ea45a691b9c5b72fde614b1e5f17bf4ae3e499084a8da6d6595082',
        'x86_64' => '9baf2bba0c2d8e7cf4e78e7a452cd69a045d4c02d4b46e2267d2bb8e5230bbe7',
    );
    die "无法识别这台 Mac 的芯片类型。\n" unless exists $hashes{$arch};
    my $exe = "./tools/cloudflared-$arch";
    die "缺少可运行的 Cloudflare 程序，请用访达重新解压整个分享包。\n" unless -x $exe;
    open my $file, '<:raw', $exe or die "无法读取 Cloudflare 程序。\n";
    die "Cloudflare 程序与官方校验值不符，已取消分享。请重新下载完整分享包。\n"
        unless Digest::SHA->new(256)->addfile($file)->hexdigest eq $hashes{$arch};
    return $exe;
}

sub start_child {
    my ($home, @command) = @_;
    pipe(my $reader, my $writer) or die "创建本地管道失败。\n";
    my $pid = fork();
    die "无法启动子进程。\n" unless defined $pid;
    if (!$pid) {
        $SIG{$_} = 'DEFAULT' for qw(HUP TERM INT PIPE);
        close $reader;
        open(STDIN, '<', '/dev/null') or POSIX::_exit(1);
        open(STDOUT, '>&', $writer) or POSIX::_exit(1);
        open(STDERR, '>&', $writer) or POSIX::_exit(1);
        close $writer;
        if ($home) {
            # Never load a named tunnel or a token from a user's shell.
            delete @ENV{grep { /^(?:TUNNEL_|CLOUDFLARED_)/ } keys %ENV};
            $ENV{HOME} = $home;
        }
        exec { $command[0] } @command or POSIX::_exit(127);
    }
    close $writer;
    return { pid => $pid, pipe => $reader, data => '' };
}

sub stop_child {
    my ($child) = @_;
    return unless $child && $child->{pid};
    my $pid = delete $child->{pid};
    return if waitpid($pid, WNOHANG) != 0;
    kill 'TERM', $pid;
    for (1..35) {
        return if waitpid($pid, WNOHANG) != 0;
        sleep .05;
    }
    kill 'KILL', $pid;
    waitpid($pid, 0);
}

my %reason = (200 => 'OK', 302 => 'Found', 400 => 'Bad Request', 403 => 'Forbidden',
              404 => 'Not Found', 405 => 'Method Not Allowed');
my $text = 'text/plain; charset=utf-8';
my $json = 'application/json';
sub route {
    my ($app, $private, $request) = @_;
    my ($start, @fields) = split /\r\n/, $request;
    return (400) unless defined($start) && $start =~ m{^([A-Z]+) (/[^\s#]*) HTTP/1\.[01]$};
    my ($method, $path) = ($1, $2);
    $path =~ s/\?.*//;
    my %headers;
    for (@fields) {
        last unless length;
        return (400) unless /^([a-zA-Z0-9_-]+):[ \t]*(.*)$/;
        my ($key, $value) = (lc($1), $2);
        return (400) if exists $headers{$key} && $key =~ /^(host|origin|x-cat-action)$/;
        $headers{$key} = $value;
    }
    my $entry;
    if ($private) {
        return (403) unless ($headers{host} // '') eq $app->{host};
        return (404) unless $path =~ s{^/\Q$app->{token}\E/}{};
        if ($path eq 'stop') {
            return (405) unless $method eq 'POST';
            return (403) unless ($headers{origin} // '') eq "http://$app->{host}"
                && ($headers{'x-cat-action'} // '') eq 'stop';
            return (200, $json, '{"stopped":true}', '', 1);
        }
        return (405) unless $method eq 'GET' || $method eq 'HEAD';
        if ($path eq 'status') {
            my $share = $app->{status} =~ /^(ready|unverified)$/ ? $app->{url} : '';
            return (200, $json, encode_json({status=>$app->{status},url=>$share}));
        }
        $entry = $app->{admin}{$path};
    } else {
        return (405) unless $method eq 'GET' || $method eq 'HEAD';
        return (302, $text, '', "Location: $path/\r\n") if $path eq '/jump' || $path eq '/ski';
        return (200, $text, $app->{check}) if $path eq '/health';
        $entry = $app->{games}{$path};
    }
    return (404) unless $entry;
    my ($type,$data,$gzip) = @$entry;
    if ($gzip && ($headers{'accept-encoding'} // '') =~ /(?:^|,)\s*gzip\s*(?:,|$)/i) {
        return (200, $type, $gzip, "Content-Encoding: gzip\r\nVary: Accept-Encoding\r\n");
    }
    return (200, $type, $data);
}

sub reply {
    my ($app,$client) = @_;
    my ($status,$mime,$body,$extra,$stop) = route($app, $client->{private}, $client->{in});
    $mime //= $text;
    $body //= $reason{$status};
    $extra //= '';
    my $policy = $client->{private}
        ? "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'"
        : "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob:; media-src data: blob:";
    my $headers = "HTTP/1.1 $status $reason{$status}\r\nContent-Type: $mime\r\n" .
        'Content-Length: '.length($body)."\r\nConnection: close\r\n" .
        "Cache-Control: private, no-store, max-age=0\r\nCDN-Cache-Control: no-store\r\n" .
        "X-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\nX-Frame-Options: DENY\r\n" .
        "Content-Security-Policy: $policy; frame-ancestors 'none'; base-uri 'none'; form-action 'none'\r\n" .
        "$extra\r\n";
    $client->{out} = $headers;
    unless ($client->{in} =~ /^HEAD /) {
        # Keep large responses separate from per-socket headers to share their storage.
        if (length($body) > 16384) { $client->{payload} = $body }
        else { $client->{out} .= $body }
    }
    $client->{offset} = 0;
    return $stop;
}

# Restrict the connector to our ephemeral game port, with no account configuration.
sub connect_tunnel {
    my ($app, $connector) = @_;
    my $temp = tempdir('cat-games-XXXXXXXX', TMPDIR=>1, CLEANUP=>1);
    my $config = "$temp/config.yml";
    open my $cfg, '>', $config or die "无法创建临时配置。\n";
    print $cfg "{}\n";
    close $cfg;
    return start_child($temp, $connector, 'tunnel', '--config', $config,
                       '--no-autoupdate', '--metrics', '127.0.0.1:0',
                       '--grace-period', '1s', '--url', $app->{origin});
}

sub check_link {
    my ($url) = @_;
    return start_child('', '/usr/bin/curl', '-q', '--silent', '--fail', '--proto', '=https',
                       '--max-time', '5', '--connect-timeout', '3', '--max-filesize', '96', "$url/health");
}

sub read_tunnel {
    my ($app, $chunk) = @_;
    my $tunnel = $app->{tunnel};
    $tunnel->{data} .= $chunk;
    if (!$app->{url} && $tunnel->{data} =~ m{(https://[a-z0-9-]{1,63}\.trycloudflare\.com)(?=[\s/|])}) {
        $app->{url} = $1;
        $app->{status} = 'checking';
        $app->{next_check} = time + .45;
        $app->{verify_since} = time;
        print "已获得临时链接，正在验证公网访问…\n";
    }
    $app->{registered} = 1 if $tunnel->{data} =~ /Registered tunnel connection/i;
    # Keep just a small rolling buffer. Tunnel logs are never sent to visitors.
    $tunnel->{data} = substr($tunnel->{data}, -4096) if length($tunnel->{data}) > 4096;
}

sub connection_failed {
    my ($app) = @_;
    return if $app->{failure_until};
    $app->{status} = 'failed';
    $app->{failure_until} = time + 2.5;
    my $log = $app->{tunnel}{data} // '';
    my $advice = $log =~ /(?:failed to resolve|no such host|dial tcp|timeout|connectivity|connection refused)/i
        ? '请检查网络及 DNS。Cloudflare Tunnel 需要出站访问 7844 端口。'
        : $log =~ /(?:429|rate limit)/i ? '临时链接请求过于频繁，请稍后重试。'
        : '请检查 Mac 的网络连接，以及系统是否允许打开 Cloudflare 程序。';
    print "\n临时连接未建立或已断开。$advice\n";
}

sub check_progress {
    my ($app,$read,$probe) = @_;
    return if !$app->{tunnel} || $app->{failure_until} || $app->{status} eq 'ready';
    if (!$app->{registered} && time - $app->{started} > 80) {
        connection_failed($app);
        return;
    }
    return unless $app->{url};
    if (time - $app->{verify_since} >= 20 && $app->{registered} && $app->{status} eq 'checking') {
        $app->{status} = 'unverified';
        print "\n已连接，Mac 还未验证公网访问。请先在手机上试开以下链接。\n$app->{url}/\n";
    }
    if (!$app->{probe} && time >= $app->{next_check}) {
        $app->{probe} = $probe->($app->{url});
        $read->add($app->{probe}{pipe});
    }
}

sub read_probe {
    my ($app,$read) = @_;
    my $probe = $app->{probe};
    my $n = sysread($probe->{pipe},my $chunk,1024);
    if ($n) {
        $probe->{data} .= $chunk if length($probe->{data}) < 128;
        return;
    }
    return if !defined($n) && $!{EINTR};
    $read->remove($probe->{pipe});
    close $probe->{pipe};
    waitpid($probe->{pid},0);
    my $good = $? == 0 && $probe->{data} eq $app->{check};
    delete $app->{probe};
    $app->{next_check} = time + ($app->{status} eq 'unverified' ? 12 : 2);
    if ($good && !$app->{failure_until}) {
        $app->{status} = 'ready';
        print "\n公网访问验证成功，把这个链接发给朋友即可\n\n  $app->{url}/\n\n";
        print "游戏由这台 Mac 提供，保持联网和唤醒。回车或 Control + C 可停止分享。\n";
    }
}

sub forget {
    my ($read,$write,$clients,$socket) = @_;
    delete $clients->{fileno $socket};
    $read->remove($socket);
    $write->remove($socket);
    close $socket;
}

sub serve {
    my ($app,$probe) = @_;
    my $read = IO::Select->new($app->{public},$app->{private});
    my $write = IO::Select->new();
    $read->add(\*STDIN) if -t STDIN;
    $read->add($app->{tunnel}{pipe}) if $app->{tunnel};
    my %clients;
    while (!$app->{stop}) {
        last if $app->{failure_until} && time > $app->{failure_until};
        check_progress($app,$read,$probe);
        my ($rd,$wr) = IO::Select->select($read,$write,undef,.2);
        for my $fh (@$rd) {
            if (fileno($fh) == fileno(STDIN)) {
                sysread($fh, my $input, 1024);
                return;
            }
            if ($fh == $app->{public} || $fh == $app->{private}) {
                my $local = $fh == $app->{private};
                my $s = $fh->accept();
                next unless $s;
                if (keys(%clients) >= ($local ? 100 : 94) || (!$local && $app->{failure_until})) {
                    close $s;
                    next;
                }
                $s->blocking(0);
                $read->add($s);
                $clients{fileno $s} = { in=>'', socket=>$s, private=>$local, until=>time + 8 };
                next;
            }
            if ($app->{probe} && $fh == $app->{probe}{pipe}) {
                read_probe($app,$read);
                next;
            }
            if ($app->{tunnel} && $fh == $app->{tunnel}{pipe}) {
                my $n = sysread($fh, my $chunk, 8192);
                if ($n) { read_tunnel($app,$chunk) }
                elsif (defined $n || !$!{EINTR}) {
                    $read->remove($fh);
                    connection_failed($app);
                }
                next;
            }
            my $c = $clients{fileno $fh};
            my $n = sysread($fh, my $chunk, 8192);
            next if !defined($n) && ($!{EINTR} || $!{EAGAIN});
            if (!$n || length($c->{in}) + $n > 16384) {
                forget($read,$write,\%clients,$fh);
                next;
            }
            $c->{in} .= $chunk;
            next unless $c->{in} =~ /\r\n\r\n/;
            if (reply($app,$c)) {
                # Disable the public listener before acknowledging the local stop action.
                close $app->{public};
                syswrite($fh, $c->{out});
                return;
            }
            $c->{until} = time + 40;
            $read->remove($fh);
            $write->add($fh);
        }
        for my $fh (@$wr) {
            my $c = $clients{fileno $fh};
            my $n = syswrite($fh,$c->{out},65536,$c->{offset});
            next if !defined($n) && ($!{EINTR} || $!{EAGAIN});
            if (!$n || ($c->{offset} += $n) == length($c->{out})) {
                if ($n && exists $c->{payload}) {
                    $c->{out} = delete $c->{payload};
                    $c->{offset} = 0;
                } else {
                    forget($read,$write,\%clients,$fh);
                }
            }
        }
        for my $c (values %clients) {
            forget($read,$write,\%clients,$c->{socket}) if time > $c->{until};
        }
    }
}


sub run {
    my ($connector, $open_browser, $probe) = @_;
    binmode STDOUT, ':encoding(UTF-8)';
    binmode STDERR, ':encoding(UTF-8)';
    STDOUT->autoflush(1);
    umask 0077;
    chdir($RealBin) or die "找不到分享包的资源目录。\n";
    open my $lock, '<', 'share.pl' or die "无法读取分享程序。\n";
    flock($lock, LOCK_EX | LOCK_NB) or die "这个分享包已在运行，请先关闭原来的分享窗口。\n";
    my $app = {token=>nonce(),check=>nonce(),status=>$connector ? 'waiting' : 'local'};
    local $SIG{PIPE} = 'IGNORE';
    local $SIG{HUP} = local $SIG{TERM} = local $SIG{INT} = sub { $app->{stop} = 1 };
    print "\n  猫咪游乐场   ·   Mac 临时分享\n\n";
    $app->{games} = game_files();
    $app->{admin} = admin_files($app->{games});
    $app->{public} = bind_local();
    $app->{private} = bind_local();
    $app->{origin} = 'http://127.0.0.1:'.$app->{public}->sockport();
    $app->{host} = '127.0.0.1:'.$app->{private}->sockport();
    my $admin_url = "http://$app->{host}/$app->{token}/";
    print "本机管理面板（请勿分享）\n  $admin_url\n\n本机游戏\n  $app->{origin}/\n\n";
    print "按回车、Control + C 或关闭此终端窗口可停止。\n";
    $app->{started} = time;
    my $ok = eval {
        if ($connector) {
            print "正在建立临时公网链接。拿到链接的人都可以访问游戏。\n";
            $app->{tunnel} = connect_tunnel($app,$connector);
        }
        if ($open_browser && system('/usr/bin/open',$admin_url) != 0) {
            print "请复制上面的本机管理地址，在浏览器中打开。\n";
        }
        serve($app,$probe);
        1;
    };
    my $problem = $@;
    close $app->{public} if defined fileno $app->{public};
    close $app->{private};
    stop_child($app->{tunnel});
    stop_child($app->{probe});
    die $problem unless $ok;
    print "\n已停止分享，临时服务已关闭。\n";
    return $app->{failure_until} ? 1 : 0;
}

unless (caller) {
    binmode STDERR, ':encoding(UTF-8)';
    my $local = @ARGV == 1 && $ARGV[0] eq '--local-only';
    die "启动参数无效。\n" if @ARGV && !$local;
    exit run($local ? undef : mac_connector(), !$local, \&check_link);
}
1;
