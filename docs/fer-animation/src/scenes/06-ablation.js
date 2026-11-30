import { $, A, S, T, E } from "../core/dom.js";
import { ABL } from "../data/metrics.js";

// 6 消融：均值 ± 标准差
export default {
  id: "s6",
  label: "消融实验",
  html: `
    <div class="abs t-title" style="left:60px;top:40px">每次只加一个改动，每组 3 个随机种子</div>
    <svg class="abs" style="left:40px;top:110px" width="1200" height="480" id="chart6"></svg>
    <div class="abs card" style="left:60px;top:600px;width:1160px;padding:16px 20px" data-a="concl">
      <span style="font-weight:600">结论：</span><span class="lbl">数据增强提升约 <b class="clay">10.3 个百分点</b>，最显著；标签平滑、Dropout 擦除、类别加权均在波动内；ResNet18 高于 VGG 约 1 个点；超参数试了 lr/batch，batch 64 单次达 71.05%。</span>
    </div>
  `,
  notes: {
    "t": "消融实验与结论",
    "plain": [
      "<b>消融实验（Ablation）</b>：本质上就是<b>控制变量做对照</b>——每次只增加或替换一个改动，其余条件保持完全一致，才能准确看出究竟是哪一项改进在起作用（配置写在 <code>train.py</code> 的 <code>EXPERIMENTS</code>）。",
      "<b>为什么要跑 3 个随机种子（均值 ± 标准差）</b>：神经网络的权重初始化和每轮数据打乱都带随机性，只跑 1 次可能是撞大运；每组独立跑 3 个种子并看波动幅度（标准差约 0.3–0.6%），结论才站得住脚。",
      "<b>六组对比与超参数</b>：<code>A0→A1</code> 加数据增强带来 <b>+10.3 个百分点</b>的硬核提升；<code>A2</code> 标签平滑、<code>A3</code> Dropout+随机擦除、<code>A5</code> 类别加权单看都在波动范围内；<code>V1</code> 换成没有残差捷径的经典直筒卷积网 <b>VGG</b>（8 层）反而低了约 1 个点。此外我们还对比了<b>超参数</b>（训练前人为设定的学习率 lr、批大小 batch size 等配置），其中 <code>batch 64</code> 单次最高达到 71.05%。"
    ],
    "say": "我们设计了严格控制变量的消融实验，并且每组实验都跑 3 个随机种子、汇报均值和标准差。结果显示，数据增强（A1）将验证集准确率从 58.87% 提升到 69.19%，远超随机波动；标签平滑（A2）、Dropout 加随机擦除（A3）和类别加权（A5）单模型来看都在正常波动范围内；换成不含残差连接的 VGG（V1）则比 ResNet18 低约 1 个百分点。超参数方面也对比了学习率和 batch size，其中 batch 64 单次表现最好，达到 71.05%。",
    "code": [
      "<code>train.py</code> 第 36–41 行（<code>EXPERIMENTS</code>）：消融配置定义",
      "<code>reports/model_selection.md</code>：A0–A3、A5、V1 与超参数的完整 PublicTest 记录"
    ],
    "qa": [
      [
        "为什么要跑 3 个随机种子？",
        "单次训练存在随机波动，规范的实验结论必须能经得起重复验证，不能凭一次运气就宣称某个方法更优。"
      ],
      [
        "为什么还试了 VGG 和类别加权？",
        "这对应课题指导里的改进方向：分别验证残差结构（ResNet18 对比 VGG）与应对类别不平衡（A5 加权损失）是否有效；实验证明 ResNet18 确实优于 VGG，而 A5 虽然单模型未超过 A1，却因为关注点不同、犯错位置不同，为后续多模型集成提供了宝贵的<b>多样性</b>。"
      ]
    ]
  },
  build(sc) {
    const g=$("#chart6"); g.innerHTML="";
     const X0=90, Y0=400, H=320, ymin=50, ymax=75, py=v=>Y0-(v-ymin)/(ymax-ymin)*H, ax=S("g",{},g);
     for(let v=50; v<=70; v+=5){ S("line",{x1:X0,x2:1150,y1:py(v),y2:py(v),stroke:"#ece8de"},ax); T(ax,X0-12,py(v)+5,v+"%",{"text-anchor":"end","font-size":14}); }
     const bars=[], errs=[], labs=[];
     ABL.forEach((a,i)=>{ const x=X0+25+i*174, w=112, col=i===0?"#b9b2a2":i===1?"#d97757":i===5?"#6a8caf":"#e3b6a3";
       bars.push(S("rect",{x,y:py(a.m),width:w,height:Y0-py(a.m),rx:8,fill:col},g));
       const eg=S("g",{},g); S("line",{x1:x+w/2,x2:x+w/2,y1:py(a.m+a.s),y2:py(a.m-a.s),stroke:"#1f1e1d","stroke-width":2},eg);
       [a.m+a.s,a.m-a.s].forEach(v=>S("line",{x1:x+w/2-10,x2:x+w/2+10,y1:py(v),y2:py(v),stroke:"#1f1e1d","stroke-width":2},eg)); errs.push(eg);
       const lg=S("g",{},g); T(lg,x+w/2,py(a.m+a.s)-12,`${a.m.toFixed(2)}±${a.s.toFixed(2)}`,{"text-anchor":"middle","font-size":14,fill:"#1f1e1d","font-weight":600});
       T(lg,x+w/2,Y0+28,a.k,{"text-anchor":"middle","font-size":17,fill:"#1f1e1d","font-weight":600}); T(lg,x+w/2,Y0+50,a.d,{"text-anchor":"middle","font-size":14}); labs.push(lg); });
     const br=S("g",{},g); const x1=X0+25+56, x2=X0+25+174+56, yb=py(74.2);
     S("path",{d:`M${x1} ${py(60.5)} V${yb} H${x2} V${py(72.4)}`,fill:"none",stroke:"#c96442","stroke-width":2.5,"stroke-dasharray":"6 4"},br);
     T(br,(x1+x2)/2,yb-10,"+10.3 个百分点",{"text-anchor":"middle","font-size":18,fill:"#c96442","font-weight":600});
     const tl=gsap.timeline({defaults:E});
     tl.from(ax.children,{opacity:0,duration:.3,stagger:.01})
       .from(bars,{attr:{y:Y0,height:0},stagger:.35,duration:.8})
       .from(errs,{opacity:0,stagger:.2,duration:.3},"-=.6").from(labs,{opacity:0,stagger:.2,duration:.3},"<")
       .from(br,{opacity:0,y:10,duration:.6})
       .from(A(sc,"concl"),{opacity:0,y:20,duration:.6});
     return tl;
  },
};
