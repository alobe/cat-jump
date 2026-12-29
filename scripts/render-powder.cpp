// Optional build step for the snow material. The game uses the precomputed WebP.
// c++ -std=c++17 -O3 -fopenmp scripts/render-powder.cpp -o /tmp/powder
// /tmp/powder | ffmpeg -loglevel error -y -f rawvideo -pix_fmt rgba -s 768x2304 -i - -frames:v 1 -c:v libwebp -quality 93 ski/art/avalanche.webp
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <vector>

namespace {
constexpr int N=192, Z=112, width=N*4;
constexpr float step=2.f/Z;
struct Color {float r,g,b;};
struct Sky {Color shade,light;};
const Sky sky[]={
    {{85,137,191},{255,255,255}},
    {{109,114,185},{255,241,233}},
    {{43,83,164},{203,249,255}}
};
std::array<unsigned char, width*N*12*4> pixels{};
std::array<float, 64*64*64> lattice;

inline float sat(float x){return std::clamp(x,0.f,1.f);}
inline float soft(float x){x=sat(x);return x*x*(3.f-2.f*x);}
inline float lerp(float a,float b,float t){return a+(b-a)*t;}
inline float noise(float x,float y,float z){
    int i=(int)std::floor(x), j=(int)std::floor(y), k=(int)std::floor(z);
    const float u=soft(x-i),v=soft(y-j),w=soft(z-k);
    auto at=[&](int x,int y,int z){return lattice[(x&63)+((y&63)<<6)+((z&63)<<12)];};
    auto row=[&](int y,int z){return lerp(at(i,y,z),at(i+1,y,z),u);};
    return lerp(lerp(row(j,k),row(j+1,k),v),lerp(row(j,k+1),row(j+1,k+1),v),w);
}

float powder(float x,float y,float z,int variant){
    const float r=std::sqrt(x*x+y*y+z*z);
    if(r>1.f)return 0;
    const bool vapour=variant>=12, hard=variant>=8&&!vapour;
    float size=hard?3.35f:vapour?1.62f:2.67f;
    float u=x*size+variant*11.1f,v=y*size+variant*27.9f,w=z*size+variant*8.6f;
    float d=(vapour?.515f:.637f)-r;
    float a=vapour?.34f:.315f;
    for(int f=0;f<6;++f){
        const float n=noise(u,v,w);
        d+=n*a;
        if(d<-.48f&&f>0)return 0;
        const float h=v;
        v=(u+w)*1.424f+n*.58f;
        u=(u-w)*1.424f-n*.51f;
        w=h*2.014f+n*.44f;
        a*=hard?.669f:.62f;
    }
    float body=soft((d+.035f)/(hard?.09f:vapour?.42f:.23f));
    return body*soft((1-r)*6.3f)*(vapour?3.f:hard?37.f:17.f);
}

void render(int variant){
    std::vector<float> density(N*N*Z),sun(N*N*Z);
    for(int z=0;z<Z;++z)for(int y=0;y<N;++y)for(int x=0;x<N;++x){
        const int i=(z*N+y)*N+x;
        density[i]=powder((x+.5f)*2/N-1,(y+.5f)*2/N-1,(z+.5f)*step-1,variant);
    }
    // Shadow rays from above and to the right. Propagate optical thickness
    // through the volume, then integrate scattered light towards the viewer.
    for(int z=1;z<Z;++z)for(int y=2;y<N;++y)for(int x=0;x<N-1;++x){
        const int i=(z*N+y)*N+x;
        const int j=i-N*N-N;
        sun[i]=.42f*sun[j]+.22f*sun[j+1]+.21f*sun[j-N]+.15f*sun[j-N+1]
              +density[j]*(step*1.4f);
    }
    for(int y=0;y<N;++y)for(int x=0;x<N;++x){
        float transmission=1.f,light=0;
        for(int z=0;z<Z&&transmission>.002f;++z){
            const int i=(z*N+y)*N+x;
            if(density[i]==0)continue;
            const float opacity=1.f-std::exp(-density[i]*step);
            const float skyLight=.27f+.202f*(1-y/(float)N);
            const float source=skyLight+.52f*std::exp(-sun[i]*.67f)+.198f*std::exp(-sun[i]*.093f);
            light+=transmission*sat(source)*opacity;
            transmission*=1.f-opacity;
        }
        const float alpha=1.f-transmission;
        if(alpha<.003f)continue;
        const float lit=sat(light/alpha);
        for(int t=0;t<3;t++){
            const auto& a=sky[t].shade;
            const auto& b=sky[t].light;
            const int p=4*((t*4*N+variant/4*N+y)*width+variant%4*N+x);
            pixels[p]=lerp(a.r,b.r,lit);
            pixels[p+1]=lerp(a.g,b.g,lit);
            pixels[p+2]=lerp(a.b,b.b,lit);
            pixels[p+3]=std::lround(255*alpha);
        }
    }
}
}
int main(){
    uint32_t state=457931u;
    for(float& v:lattice){
        state=state*1664525u+1013904223u;
        v=(state>>8)/8388608.f-1;
    }
    #pragma omp parallel for num_threads(4)
    for(int i=0;i<16;i++)render(i);
    return std::fwrite(pixels.data(),1,pixels.size(),stdout)==pixels.size()?0:1;
}
