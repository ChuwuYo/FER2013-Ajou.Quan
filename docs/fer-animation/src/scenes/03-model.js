import { $, A, S, T, E } from "../core/dom.js";

// 3 模型：逐层出现，特征图越来越小、通道越来越多；残差块
export default {
  id: "s3",
  label: "模型",
  html: `
    <div class="abs t-title" style="left:60px;top:40px">ResNet18，为 48×48 小图改了三处</div>
    <svg class="abs" style="left:0;top:110px" width="1280" height="360" id="net3"></svg>
    <div class="abs card" style="left:60px;top:490px;width:560px;padding:18px" data-a="why">
      <div style="font-weight:600;margin-bottom:6px">为什么改？</div>
      <div class="lbl" style="line-height:1.7">原版第一层 7×7、步长 2，再接 maxpool，<b class="clay">48 一上来就缩到 12</b>，细节丢光。改成 3×3、步长 1、去掉 maxpool 后，最后还剩 6×6。</div>
    </div>
    <svg class="abs" style="left:660px;top:480px" width="560" height="200" id="res3"></svg>
  `,
  notes: {
    "t": "模型结构",
    "plain": [
      "<b>ResNet18、通道与特征图</b>：ResNet18 是一个 18 层的卷积神经网络（CNN），全代码写在 <code>model.py</code>（仅 19 行）。输入灰度图只有 <b>1 个通道</b>（亮度），每层卷积会提取出很多张“<b>特征图</b>”（浅层抓边缘线条，中层抓眉眼嘴角，深层组合成表情），通道数从 64 逐级扩到 512，空间尺寸则逐步缩小。",
      "<b>为什么要改三处</b>：原版 ResNet18 面向 224×224 彩色大图，首层用大卷积核（<code>7×7</code>、<b>步长 2</b> 即每次跨 2 格）再接<b>最大池化（<code>maxpool</code></b>，取邻域最大值把图再缩一半），会把 48×48 小脸瞬间压成 12×12、细节糊光。我们改成 <b>1 通道 3×3 / 步长 1</b> 并<b>去掉 maxpool</b>，让特征图尺寸温和过渡：<b>48 → 24 → 12 → 6</b>。",
      "<b>残差块（<code>F(x)+x</code>）、BN 与 ReLU</b>：图里的 <b>BN（批归一化）</b>负责稳住每层输出的数值分布，<b>ReLU（激活函数）</b>把负数归零以引入非线性表达能力；而<b>残差连接（<code>+x</code>）</b>相当于修了一条直通捷径，让输入绕过卷积直接加到输出上，反向传播时梯度也能顺畅回传。",
      "<b>全局平均池化 + Dropout + FC</b>：最后把 512 张 6×6 特征图各求一个平均值，压成 512 个特征数；经过 <code>Dropout</code>（训练时随机关掉一部分神经元防止偷懒死记），再由全连接层（<code>FC / Linear</code>）映射成 7 类表情分数。"
    ],
    "say": "模型定义在 model.py 里，是基于 PyTorch 的 ResNet18 从头训练的。针对 48×48 灰度小图，我们专门做了三处改造：第一层 conv1 改成单通道 3×3、步长 1；去掉紧随其后的 maxpool 来保留空间细节，使四个残差阶段的特征图尺寸依次为 48、24、12 和 6；最后在全连接层前加入可配置的 Dropout，输出 7 类分数。残差连接 F(x)+x 则保证了深层网络的梯度能够顺畅回传。",
    "code": [
      "<code>model.py</code> 第 7–18 行（<code>build_model</code>）：全文件就 19 行，第 15–17 行就是全部三处改造"
    ],
    "qa": [
      [
        "为什么不用预训练权重？",
        "ImageNet 预训练模型是在 224×224 彩色自然物体上学的，和 48×48 灰度人脸域差异很大；而且改造首层后从头训练也能轻松超过 70%，结构更干净、更好解释。"
      ],
      [
        "残差连接有什么用？",
        "反向传播时，误差梯度可以沿着 +x 这条捷径直接往回传，避免深层网络层数一多就出现“梯度越传越弱（梯度消失）”或“越深反而越难训（退化）”的问题。"
      ],
      [
        "参数量大约多少？",
        "约 1100 万（标准 ResNet18 量级）。"
      ]
    ]
  },
  build(sc) {
    const g=$("#net3"); g.innerHTML="";
     const L=[["输入","1×48×48",48,1,"#cfc9bb"],["conv1 3×3","64×48×48",48,2,"var(--clay)"],["layer1","64×48×48",48,2,"#b9b2a2"],["layer2","128×24×24",24,3,"#a69e8c"],["layer3","256×12×12",12,4,"#8f8676"],["layer4","512×6×6",6,5,"#6f675a"],["全局池化","512",3,5,"#5e5d59"],["Dropout+FC","7 类",3,2,"var(--clay)"]];
     const blocks=[]; let x=40;
     L.forEach(([n,sh,s,w,c],i)=>{ const h=Math.max(30,s*4.6), bw=26+w*10, y=170-h/2;
       const grp=S("g",{},g); S("rect",{x,y,width:bw,height:h,rx:8,fill:c},grp);
       T(grp,x+bw/2,y-14,n,{"text-anchor":"middle","font-size":16,fill:"#1f1e1d","font-weight":600});
       T(grp,x+bw/2,y+h+26,sh,{"text-anchor":"middle","font-size":14});
       if(i<L.length-1) S("path",{d:`M${x+bw+6} 170h${118-bw-14}`,stroke:"#8f8c84","stroke-width":2,"marker-end":"url(#ah)"},grp);
       blocks.push(grp); x+=150; });
     const defs=S("defs",{},g), m=S("marker",{id:"ah",markerWidth:8,markerHeight:8,refX:6,refY:4,orient:"auto"},defs); S("path",{d:"M0 0 8 4 0 8z",fill:"#8f8c84"},m);
     const dot=S("circle",{cx:40,cy:170,r:9,fill:"var(--clay)"},g);
     const out=T(g,1180,175,"",{"font-size":18,fill:"#c96442","font-weight":600});
     // 残差块示意
     const r=$("#res3"); r.innerHTML="";
     T(r,10,24,"残差块：输出 = F(x) + x",{"font-size":17,fill:"#1f1e1d","font-weight":600});
     T(r,20,112,"x",{"font-size":20,fill:"#1f1e1d"});
     S("path",{d:"M40 106h40",stroke:"#5e5d59","stroke-width":2},r);
     S("rect",{x:80,y:84,width:240,height:44,rx:8,fill:"#ece8de"},r); T(r,200,112,"卷积 → BN → ReLU → 卷积 → BN",{"text-anchor":"middle","font-size":14});
     S("path",{d:"M320 106h60",stroke:"#5e5d59","stroke-width":2},r);
     S("circle",{cx:396,cy:106,r:16,fill:"#fff",stroke:"#5e5d59","stroke-width":2},r); T(r,396,112,"+",{"text-anchor":"middle","font-size":20,fill:"#1f1e1d"});
     S("path",{d:"M412 106h50",stroke:"#5e5d59","stroke-width":2},r); T(r,470,112,"ReLU",{"font-size":15});
     const skip=S("path",{d:"M50 106 C50 170 396 170 396 122",stroke:"#d97757","stroke-width":3,fill:"none"},r);
     T(r,200,186,"捷径：梯度可以直接往回传",{"text-anchor":"middle","font-size":14,fill:"#c96442"});
     const len=skip.getTotalLength(); skip.style.strokeDasharray=len;
     const tl=gsap.timeline({defaults:E});
     tl.from(blocks,{opacity:0,y:20,stagger:.22,duration:.5})
       .to(dot,{attr:{cx:x-150+30},duration:2.2,ease:"power1.inOut"})
       .call(()=>out.textContent="→ 快乐")
       .from(A(sc,"why"),{opacity:0,y:20,duration:.6})
       .from(r.children,{opacity:0,stagger:.04,duration:.3},"<")
       .fromTo(skip,{strokeDashoffset:len},{strokeDashoffset:0,duration:1.2,ease:"power2.inOut"});
     return tl;
  },
};
