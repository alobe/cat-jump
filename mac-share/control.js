'use strict'
const $ = id => document.getElementById(id)
const choices = Array.from(document.querySelectorAll('button[data-path]'))
let base = '', suffix = '/', closed = false, stopping = false, misses = 0, flashTimer
function flash(msg) {
  clearTimeout(flashTimer)
  $('flash').textContent = msg
  flashTimer = setTimeout(() => { $('flash').textContent = '' }, 3200)
}
function select(path) {
  suffix = path
  choices.forEach(button => button.setAttribute('aria-pressed', button.dataset.path === path))
  const url = base + path
  $('url').value = $('visit').href = url
  $('copy-label').textContent = '复制链接'
  $('copy').classList.remove('copied')
  const qr = qrcode(0, 'M')
  qr.addData(url, 'Byte')
  qr.make()
  const n = qr.getModuleCount(), size = 12, canvas = $('code')
  canvas.width = canvas.height = size * (n + 8)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#0c2a48'
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) if (qr.isDark(y, x)) ctx.fillRect((x+4)*size, (y+4)*size, size, size)
  }
}
choices.forEach(button => button.onclick = () => select(button.dataset.path))
$('url').onclick = () => $('url').select()
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('url').value)
  } catch {
    $('url').select()
    if (!document.execCommand('copy')) {
      flash('链接已选中，按 ⌘ C 复制')
      return
    }
  }
  $('copy-label').textContent = '已复制'
  $('copy').classList.add('copied')
  flash('链接已复制，可以发给朋友了')
}
function show(status, badge, title, detail, state, hint) {
  document.body.dataset.status = status
  $('badge').textContent = badge
  $('title').textContent = title
  $('detail').textContent = detail
  $('state').textContent = state || ''
  $('hint').textContent = hint || ''
  $('panel').hidden = !base || closed
  $('empty').hidden = !$('panel').hidden
  $('ring').hidden = closed
  $('foot').hidden = closed
}
function finish(stopped) {
  closed = true
  base = ''
  $('url').value = ''
  $('visit').removeAttribute('href')
  $('code').width = 0
  flash('')
  if (stopped) {
    show('stopped', '已关闭', '分享已停止', '新的访问请求已关闭。', '可以关掉这个页面了', '想再玩一次？双击「开始分享.command」会生成新链接。')
  } else {
    show('error', '未连接', '已与本机程序断开', '请查看启动分享的终端窗口。', '暂时无法确认分享状态', '如果终端仍在运行，按 Control + C 停止分享。重新启动后请使用新面板。')
  }
}
async function request(path, init = {}) {
  const ctrl = new AbortController()
  const timeout = setTimeout(() => ctrl.abort(), 5000)
  try {
    const result = await fetch(path, { ...init, signal: ctrl.signal, cache: 'no-store' })
    if (!result.ok) throw Error('HTTP ' + result.status)
    return await result.json()
  } finally { clearTimeout(timeout) }
}
$('stop').onclick = async () => {
  if (stopping) return
  stopping = true
  $('stop').disabled = true
  $('stop').textContent = '正在停止…'
  try {
    const answer = await request('stop', { method:'POST', headers:{'X-Cat-Action':'stop'} })
    finish(answer.stopped === true)
  } catch { finish(false) }
}
async function refresh() {
  if (closed || stopping) return
  try {
    const data = await request('status')
    if (closed || stopping) return
    misses = 0
    if (data.status === 'ready' || data.status === 'unverified') {
      if (base !== data.url) { base = data.url; select(suffix) }
      if (data.status === 'ready') {
        show('ready', '正在分享', '邀请朋友来玩', '扫码或复制链接，拿到链接的人都能直接玩。')
      } else {
        show('checking', '等待验证', '临时链接已生成', '本机还没连通公网地址，请先试着打开游戏。')
      }
    } else if (data.status === 'checking') {
      show('waiting','正在连接','正在验证公网地址','已生成临时链接，正在检查能否从外网访问。','正在确认连接…','首次连接可能需要一点时间，请保持终端开启。')
    } else if (data.status === 'local') {
      show('local','本机模式','游戏已在本机启动','当前没有向公网分享。','仅供本机测试','从终端打开本机游戏地址，按下方按钮可停止。')
    } else if (data.status === 'failed') {
      closed = true
      show('error','未连接','分享未能启动','本次分享已关闭。','请检查 Mac 的网络连接','确认网络允许 Cloudflare Tunnel 连接，查看终端提示后重新启动。')
    }
  } catch {
    if (!stopping && ++misses >= 3) return finish(false)
  }
  if (!closed) setTimeout(refresh, base ? 1800 : 900)
}
refresh()
