# FER2013 人脸表情识别

基于 PyTorch 从头训练的 7 类人脸表情识别系统（愤怒、厌恶、恐惧、快乐、悲伤、惊讶、中性）。模型采用面向 48×48 灰度图改造的 ResNet18，最终由 **9 个模型（A1、A2、A5 各 3 个随机种子）** 结合水平翻转 TTA 做概率平均集成。

---

## 核心结果

| 指标 | 最终方案（9 模型集成） | 最佳单模型（`hp_bs64/A1_s0`） | 说明 |
|---|---|---|---|
| **测试集 `PrivateTest` 准确率** | **73.50%** | 71.97% | 3,589 张，方案定案后最终评估 |
| 验证集 `PublicTest` 准确率 | 71.69% | 71.05% | 3,589 张，用于调参、早停与选型 |

- 完整测试集报告（准确率、各类 Precision / Recall / F1、混淆矩阵）：9 模型见 `reports/PrivateTest_ensemble9/`，最佳单模型见 `reports/PrivateTest/`。
- 验证集选型与全部实验记录见 `reports/model_selection.md`。

---

## 快速开始

### 1. 准备数据
将 FER2013 数据文件 `icml_face_data.csv`（或 `fer2013.csv`）放入 `data/` 目录。首次运行会自动解析 CSV 并生成缓存 `data/fer2013.npz`（约 1 分钟，后续加载约 1 秒）。

### 2. Windows 一键脚本（推荐）
首次双击会自动创建 `.venv` 虚拟环境并安装依赖（检测到 NVIDIA 显卡/CUDA 时自动安装 GPU 版 PyTorch，未检测到时自动安装 CPU 版 PyTorch，可正常运行评估与演示）：

| 脚本 | 用途 |
|---|---|
| `scripts\verify_test.bat` | 在 `PrivateTest` 上复核准确率：选 `1` 输出 9 模型 `0.7350`，选 `2` 输出最佳单模型 `0.7197` |
| `scripts\start_demo.bat` | 选择 `1`（9 模型）或 `2`（单模型），启动 Gradio 网页演示并自动打开浏览器 |
| `scripts\train.bat` | 本地复现训练（默认 `A1`、种子 `0`，输出到 `runs_local\A1_s0\`，支持断点续训） |
| `scripts\setup_env.bat` | 单独初始化虚拟环境与依赖 |

### 3. 命令行用法

```bash
# 安装依赖（如需 GPU 版 PyTorch，可再执行下一行）
pip install -r requirements.txt
pip install torch torchvision --index-url https://download.pytorch.org/whl/cu126

# 数据体检与自动测试
python check_data.py                                          # 生成 reports/data_check/report.md
pytest tests                                                  # 运行 9 项自动化校验

# 复核最终测试集准确率（PrivateTest）
python evaluate.py                                            # 9 模型集成（默认读取 runs/final_runs.txt）
python evaluate.py --single                                   # 最佳单模型（读取 runs/best_single.txt）

# 本地训练与验证集评估
python train.py --exp A1 --seed 0 --out runs_local            # 训练（中断后加 --resume 续训）
python evaluate.py --runs runs_local/A1_s0 --split PublicTest # 在验证集上评估自训模型

# 启动网页演示
python app.py                                                 # 默认加载最终 9 模型
python app.py --runs runs_local/A1_s0                         # 加载自训模型
```

> **防误覆盖保护**：`runs/` 存放最终交付权重，本地训练请始终指定 `--out runs_local`。即使遗漏，`train.py` 检测到已有 `best.pt` 也会拒绝覆盖；`evaluate.py` 也会拦截不同模型组覆盖最终 `PrivateTest` 报告。

---

## 数据划分与防泄漏规范

| 子集 | 角色 | 样本量 | 用途 | 对应脚本 |
|---|---|---|---|---|
| `Training` | 训练集 | 28,709 | 更新模型参数、统计归一化均值/标准差 | `train.py` |
| `PublicTest` | 验证集 | 3,589 | 早停、保存 `best.pt`、消融对比、决定 TTA 与集成方案 | `train.py`、`evaluate.py --split PublicTest` |
| `PrivateTest` | 测试集 | 3,589 | 仅用于最终方案评估与结果复核 | 仅 `evaluate.py` 读取 |

- **数据体检（`check_data.py`）**：三个子集的样本数、标签范围（0–6）、尺寸（48×48）与归一化统计均通过校验；同时检出 13 张近纯色空白图，以及 `PublicTest`（280 张）和 `PrivateTest`（288 张）与 `Training` 的重复图，为严格遵守官方协议未做删改。
- **自动化防泄漏检查（`pytest tests`）**：共 9 项测试，验证训练流程从不读取 `PrivateTest`、源码中仅限必要文件出现 `PrivateTest`、前端与评估预处理及推理误差 `< 1e-5`、且训练不会覆盖已有权重。

---

## 模型与训练方案

- **网络改造（`model.py`）**：以标准 ResNet18 为基础，针对 48×48 灰度小图修改三处——首层 `conv1` 改为单通道 `3×3`（步长 1）、移除首层 `maxpool` 以保留空间分辨率（特征图尺寸 `48 → 24 → 12 → 6`）、全连接层前支持可配置 `Dropout`，输出 7 类。
- **统一预处理（`dataset.py`）**：训练、评估与网页演示共用 `build_transform()`（像素除以 255，按训练集均值 `0.5077`、标准差 `0.2550` 标准化）。训练阶段额外开启随机水平翻转与仿射变换（旋转 ±10°、平移 10%、缩放 0.9–1.1）。
- **优化与调度（`train.py`）**：SGD（`lr=0.01`、Nesterov 动量 `0.9`、`weight_decay=5e-4`），`batch_size=128`，`ReduceLROnPlateau`（按 `PublicTest` 准确率，5 轮不升减半），连续 20 轮不升早停（上限 100 轮），GPU 启用混合精度（AMP）。Colab T4 单轮耗时约 26 秒，详见 `docs/训练过程说明.md`。

---

## 实验结果（均在验证集 `PublicTest` 上对比）

### 消融实验（每组 3 个随机种子，均值 ± 标准差）

| 实验 | 相对配置改动 | 验证准确率（无 TTA） | 开启翻转 TTA | 结论 |
|---|---|---|---|---|
| `A0` | 基线：无数据增强 | 58.87% ± 0.61 | 59.35% ± 0.78 | 第 17 轮后严重过拟合（训练集 99.7%） |
| `A1` | + 随机翻转 / 旋转 / 平移 / 缩放 | 69.19% ± 0.52 | 70.08% ± 0.23 | 提升约 **+10.3 个百分点**，最核心改进 |
| `A2` | A1 + 标签平滑（0.1） | 69.26% ± 0.46 | 69.50% ± 0.81 | 与 A1 差距在种子波动内 |
| `A3` | A1 + Dropout 0.4 + RandomErasing | 68.83% ± 0.31 | 69.56% ± 0.21 | 未见稳定提升，处于波动范围内 |
| `A5` | A1 + 类别加权损失 | 68.88% ± 0.30 | 69.44% ± 0.55 | 单模型未超 A1，但为集成提供多样性 |
| `V1` | A1 增强 + 8 层 VGG 风格 CNN（无残差） | 68.71% ± 0.58 | 69.10% ± 0.31 | 比 ResNet18 低约 1 个百分点 |

- **翻转 TTA**：12 个模型中有 10 个在 `PublicTest` 上受益，每个模型是否启用 TTA 由其各自在验证集上的结果决定并写入 `summary.json`。
- **集成对比（`PublicTest`）**：`A1×3` 为 71.50%，`A2×3` 为 70.63%，`A5×3` 为 70.94%，`A1+A2×6` 为 71.52%，**`A1+A2+A5×9` 为 71.69%**（最终采用方案）。
- **超参数探索（`A1` 种子 0，单次运行）**：`batch 64` 最高（**71.05%**，即最佳单模型 `hp_bs64/A1_s0`）；基准 `lr=0.01, batch=128` 为 70.08%；`lr=0.02` 为 69.71%（无 TTA）；`lr=0.005` 为 68.60%；`batch 256` 为 68.40%。

---

## 网页演示（`app.py`）

- **实时摄像头**：后端在缩略图上使用 OpenCV **YuNet** 检测人脸并按双眼转正裁剪，前端叠加 Canvas 实时画框并显示表情标签。
- **上传 / 拍照**：支持本地上传或拍照识别，展示 7 类预测概率与模型实际输入的 48×48 灰度人脸图。
- **口径一致**：演示推理与 `evaluate.py` 复用同一套 `preprocess_face`、模型权重与 TTA 逻辑，仅作展示，不参与任何测试集评估。

---

## 目录结构

```text
dataset.py              数据读取（CSV → npz 缓存）、划分、预处理与增强
model.py                面向 48×48 灰度图改造的 ResNet18
utils.py                随机种子、DataLoader、TTA 推理、模型加载与曲线绘制
train.py                训练脚本（A0–A3、A5、V1，支持断点续训）
evaluate.py             评估与集成脚本（唯一读取 PrivateTest 的脚本）
check_data.py           数据体检脚本
app.py                  Gradio 网页演示
runs/                   训练权重、日志与曲线（含 final_runs.txt、best_single.txt）
reports/                数据体检、模型选型与最终测试集报告
tests/                  pytest 自动测试（9 项）
assets/                 YuNet 人脸检测模型（仅用于网页演示）
scripts/                Windows 一键脚本（verify_test / start_demo / train / setup_env）
docs/                   技术方案、训练说明、代码详解及离线讲解动画（FER项目讲解动画.html）
```

---

## 局限性

- 类别分布高度不平衡（厌恶训练样本仅 436 张）；测试集上恐惧类召回率最低（51.1%），最易与悲伤、愤怒混淆，主要受限于 48×48 低分辨率及标签本身歧义。
- `A3` 有两个种子接近 100 轮上限（第 92、81 轮）才取得最佳，可能尚未完全收敛；超参数实验每项仅运行了 1 个种子。
- 模型仅在 FER2013 上训练，实际摄像头场景的光照、角度和背景分布不同，识别准确率会随场景波动。

---

## 参考与致谢

- [LetheSec/Fer2013-Facial-Emotion-Recognition-Pytorch](https://github.com/LetheSec/Fer2013-Facial-Emotion-Recognition-Pytorch)：参考了 ResNet 首层 `3×3`、去 `maxpool` 与数据增强思路；代码由本项目独立编写，未使用其权重，并修正了原仓库拿 `PrivateTest` 选模型的做法（详见 `references/references.yaml`）。
- [YuNet](https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet)（OpenCV Zoo，MIT 许可）：仅用于网页演示中的人脸检测定位。
- 依赖框架：PyTorch、torchvision、scikit-learn、matplotlib、Gradio、OpenCV。
