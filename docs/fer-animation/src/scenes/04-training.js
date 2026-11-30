import { $, $$, A, S, T, div, E } from "../core/dom.js";
import { CLS } from "../data/metrics.js";

// 4 训练循环
export default {
  id: "s4",
  label: "训练",
  html: `
    <div class="abs t-title" style="left:60px;top:40px">训练 = 不停地猜、算错多少、往回改</div>
    <svg class="abs" style="left:40px;top:100px" width="620" height="560" id="loop4"></svg>
    <div class="abs card" style="left:700px;top:110px;width:520px;padding:20px" data-a="ce">
      <div style="font-weight:600">损失函数：交叉熵 CrossEntropy</div>
      <div class="lbl" style="margin:6px 0 12px">softmax 把 7 个分数变成概率，loss = −ln(正确类的概率)</div>
      <div id="sm4"></div>
      <div class="num" style="font-size:24px;margin-top:12px">loss = −ln(<span class="clay">0.70</span>) = <span class="clay">0.36</span> <span class="lbl">（示意）</span></div>
      <div class="lbl" style="margin-top:4px">猜得越准，正确类概率越接近 1，loss 越接近 0</div>
    </div>
    <div class="abs" style="left:700px;top:440px;width:520px" id="cfg4"></div>
  `,
  notes: {
    "t": "训练过程与损失函数",
    "plain": [
      "<b>batch 128 与 epoch（一轮）</b>：每次取 128 张图（一个 <b>batch</b>）算一次错、改一次参数；把 28,709 张训练图全部过一遍叫做 <b>1 个 epoch</b>（核心循环写在 <code>train.py</code>）。",
      "<b>前向传播 + softmax + 交叉熵（<code>CrossEntropyLoss</code>）</b>：图片送进模型算出 7 个原始分数（<code>logits</code>）叫<b>前向传播</b>，<code>softmax</code> 把它们转成相加为 1 的概率；<b>交叉熵</b>就是扣分规则——正确类别的概率越低扣分越狠，越接近 1 则 loss 越接近 0。",
      "<b>反向传播、梯度与 SGD</b>：算完 loss 后从输出逐层往回推算每个参数该往哪改（方向和幅度就是<b>梯度</b>），这个过程叫<b>反向传播</b>；再用 <b>SGD 优化器</b>更新参数，配合 <b>Nesterov 动量 0.9</b>（借“惯性”少走弯路）和<b>权重衰减（weight decay 5e-4</b>，轻微惩罚过大参数防死记硬背）。",
      "<b>学习率衰减、早停、AMP 与 .pt</b>：学习率（lr 0.01）控制每次改参数的步幅；PublicTest 连续 5 轮没涨就把步幅减半（<code>ReduceLROnPlateau</code>），连续 20 轮没涨就提前结束（<b>早停</b>）；GPU 上开<b>混合精度（AMP）</b>用半精度浮点提速省显存，最佳参数保存为 PyTorch 权重文件 <code>best.pt</code>。"
    ],
    "say": "训练流程全部在 train.py 里完成：每批取 128 张图做前向传播得到 7 类分数，用交叉熵损失 CrossEntropyLoss 计算误差，再通过反向传播求梯度，并由 SGD 优化器（初始学习率 0.01、Nesterov 动量 0.9、权重衰减 5e-4）更新参数。每轮结束后都在 PublicTest 上验证，连续 5 轮不升就将学习率减半，连续 20 轮不升触发早停，最多训练 100 轮，所有指标都会实时写入 log.csv。",
    "code": [
      "<code>train.py</code> 第 60–92 行：<code>train_one_epoch</code>（单轮训练）与 <code>validate</code>（验证）",
      "<code>train.py</code> 第 122–128 行：损失函数、SGD 优化器、学习率调度器、混合精度",
      "<code>train.py</code> 第 145–169 行：训练循环、早停、保存 <code>best.pt</code> 与断点续训 <code>last.pt</code>"
    ],
    "qa": [
      [
        "交叉熵为什么适合分类？",
        "它直接衡量模型预测的概率分布与真实标签之间的差距，重点惩罚“正确类概率给得太低”的情况，优化方向与提升分类准确率高度一致。"
      ],
      [
        "标签平滑（Label Smoothing）是什么？",
        "把正确类别的目标概率从绝对的 1 放宽到 0.9，把剩余 0.1 均匀分给其他 6 类，防止模型对训练标签过度自信（对应 A2 实验）。"
      ],
      [
        "best.pt 按什么标准保存？",
        "只按 PublicTest（验证集）准确率最高的那一轮保存，全程绝不接触 PrivateTest。"
      ]
    ]
  },
  build(sc) {
    const g=$("#loop4"); g.innerHTML="";
     const cx=300, cy=270, R=200;
     const nodes=["取一批 128 张图","前向：得到 7 个分数","交叉熵算 loss","反向传播求梯度","SGD 更新参数"];
     const ring=S("circle",{cx,cy,r:R,fill:"none",stroke:"#e6e2d8","stroke-width":3},g);
     const dot=S("circle",{cx:cx,cy:cy-R,r:10,fill:"#c96442"},g);
     const ns=nodes.map((n,i)=>{ const a=-Math.PI/2+i*2*Math.PI/5, x=cx+R*Math.cos(a), y=cy+R*Math.sin(a);
       const grp=S("g",{},g); const w=n.length*17+28;
       S("rect",{x:x-w/2,y:y-22,width:w,height:44,rx:22,fill:i===2?"#d97757":"#fff",stroke:i===2?"#d97757":"#e6e2d8"},grp);
       T(grp,x,y+6,n,{"text-anchor":"middle","font-size":16,fill:i===2?"#fff":"#1f1e1d"}); return grp; });
     T(g,cx,cy-6,"一轮 = 把 28709 张",{"text-anchor":"middle","font-size":17,fill:"#1f1e1d"});
     T(g,cx,cy+20,"全部过一遍",{"text-anchor":"middle","font-size":17,fill:"#1f1e1d"});
     // softmax 示意条
     const sm=$("#sm4"); sm.innerHTML="";
     const pr=[.06,.01,.05,.70,.05,.06,.07];
     pr.forEach((p,i)=>div(`<span style="width:110px;font-size:14px">${CLS[i].split(" ")[0]}</span><span style="flex:1;height:10px;background:#ece8de;border-radius:5px;overflow:hidden"><i class="pb" style="display:block;height:100%;width:${p*100}%;background:${i===3?"var(--clay)":"#b9b2a2"}"></i></span><span class="num" style="width:44px;text-align:right;font-size:14px">${p.toFixed(2)}</span>`,"display:flex;align-items:center;gap:10px;margin:5px 0",sm));
     const c=$("#cfg4"); c.innerHTML="";
     ["学习率 0.01，SGD + Nesterov 动量 0.9","5 轮验证准确率不升 → 学习率减半","20 轮不升 → 早停，最多 100 轮","weight decay 5e-4 · batch 128 · GPU 混合精度"].forEach(s=>div(s,"margin-bottom:10px;font-size:16px;padding-left:14px;border-left:3px solid var(--clay)",c));
     const tl=gsap.timeline({defaults:E}), o={a:0};
     tl.from(ring,{opacity:0,duration:.4}).from(ns,{opacity:0,scale:.7,transformOrigin:"center",stagger:.15,duration:.4,ease:"back.out(2)"})
       .from(A(sc,"ce"),{opacity:0,x:30,duration:.6},"<.3")
       .from($$(".pb",sm),{width:0,stagger:.06,duration:.6},"<.3")
       .to(o,{a:Math.PI*4,duration:5,ease:"none",onUpdate:()=>{gsap.set(dot,{attr:{cx:cx+R*Math.sin(o.a),cy:cy-R*Math.cos(o.a)}})}},"<")
       .from(c.children,{opacity:0,x:20,stagger:.15,duration:.4},"<1");
     return tl;
  },
};
