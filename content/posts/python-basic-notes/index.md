---
title: "Python 基础学习笔记：从训练参数到异步请求"
date: 2026-12-24T22:31:00+08:00
draft: false
slug: python-basic-notes
description: "从 hello.py 里的训练参数开始，记录 Python 的条件判断、数据结构、文件读写、模型类和异步请求。"
summary: "第 5 轮的 loss 明明回升了，怎么一打印就看不出来了？三个请求分别等 2、3、4 秒，程序怎么跑了 13 秒？"
categories: [学习记录]
tags: [Python, AI 应用开发, 异步编程]
showTableOfContents: true
---

## 第 1 章　先跑通 hello.py

学 Python 的第一天，我在 `hello.py` 里写下了训练轮数、学习率和模型名。给 `text_data` 赋值时漏了个 `=`，连后面的 `hello` 都打印不出来。

Python 要先解析整个文件。哪怕把 `print("hello")` 挪到第一行，后面的语法错误没改，依然看不到输出。

## 第 2 章　在 PyCharm 里打断点

用第 3.2 节修正过的 `control_structure.py`，在判断模型能否上线的那一行打个断点。点 Debug，先看 `is_accuracy_ok` 和 `is_speed_ok` 各自的值，再用 Step Over 看程序走进哪个分支。

这次我想弄清楚一件事。**明明写了两个条件，为什么改了推理耗时，结果却没变？**

## 第 3 章　基础语法与控制结构

### 3.1 从训练参数看数据类型

```python
epoch = 100
label = 1
sample_count = 1000

learning_rate = 0.001
accuracy = 0.956
loss = 0.027

is_trained = True
is_cuda_available = False

model_name = "GPT-6.3-Astra"
text_data = "我正在使用GPT最新模型"
file_path = "./DATASET/TRAIN.CSV"

print(type(epoch))
print(type(accuracy))
```

`epoch` 和 `sample_count` 都是整数，学习率、准确率和损失值用浮点数表示。`is_trained` 记录是否训练过，`is_cuda_available` 记录 CUDA 是否可用。这里的状态和模型名都是练习用的示例值，程序没有检测显卡，也没加载模型。

接着在 `hello.py` 里读两次输入。

```python
print("hello")
print(f"模型名字：{model_name}")
user_input = input("请输入你的AI问题")
print("你的问题是", user_input)

age = int(input("请输入你的年龄"))
```

两次都用 `input()` 读输入。问题直接打印，年龄先用 `int()` 转成整数。键盘上敲的是数字，读进来依然是字符串。要是年龄填了 `abc123`，就会碰到第 8 章里的 `ValueError`。

### 3.2 准确率合格，模型就能上线吗？

`control_structure.py` 里，我给准确率分了三个等级。上线还有一条要求，推理耗时得小于 100 毫秒。原来只写了耗时判断，没给变量赋值，这里先补一个 120 毫秒来试。

```python
model_accuracy = 0.92
inference_time = 120  # 测试值，单位为毫秒

if model_accuracy >= 0.95:
    print("优秀")
elif model_accuracy >= 0.85:
    print("合格")
else:
    print("不合格")

is_accuracy_ok = model_accuracy >= 0.95
is_speed_ok = inference_time < 100

if is_accuracy_ok and is_speed_ok:
    print("模型满足上线条件")
else:
    print("模型不满足上线条件")
```

输出是“合格”和“模型不满足上线条件”。到这里，我原先那句 `is_accuracy_ok and is_accuracy_ok` 看起来也能给出正确答案。

问题出在测试用的 `0.92` 上。我先算了 `is_accuracy_ok` 和 `is_speed_ok`，再用 `and` 把它们连起来。准确率只有 0.92，左边已经是 `False`，`and` 就不再读取右边的 `is_speed_ok`。注意，上一行的耗时比较已经做过了。把准确率改到刚好优秀，再试一次。

| 准确率 | 耗时 (ms) | 重复判断 | 修正后 |
| --- | ---: | :---: | :---: |
| 0.92 | 120 | False | False |
| 0.95 | 120 | True | False |
| 0.95 | 100 | True | False |
| 0.95 | 99 | True | True |

后面三行只改耗时就能看出区别。**想测第二个条件，得先让第一个条件通过。**

![准确率 0.92 时短路。达到 0.95 后，耗时 100 毫秒不通过，99 毫秒通过。](and-check.svg)

### 3.3 一共调用了几次？

`循环语句.py` 里，固定跑十轮用 `range(1, 11)`，逐条处理样本就直接遍历列表。到了模拟接口调用，我给次数设了个上限。

```python
for epoch in range(1, 11):
    print(f"第{epoch}次调用完成")

train_data = [
    "样本1", "样本2", "样本3"
]
for sample in train_data:
    print(f"正在处理{sample}")

max_retry = 3
retry_count = 0
api_success = False

while (
    retry_count < max_retry
    and not api_success
):
    print(
        f"第{retry_count + 1}次调用 AI 接口"
    )

    if retry_count == 1:
        api_success = True

    retry_count += 1
```

`retry_count` 从 0 开始，打印时加了 1。所以走到 `retry_count == 1`，屏幕上看到的是第 2 次调用。此时把 `api_success` 改成 `True`，下一次检查 `while` 条件时就退出了。

这里的 `max_retry = 3` 算上了第一次调用，最多只会重试两次。

```python
data_list = [1, 2, None, 3, None, 5]
for data in data_list:
    if data is None:
        continue
    print(f"处理有效数据：{data}")
```

这段会依次打印 1、2、3、5。如果把最后一句放在循环外，跑完只会打印最后一个值 5。缩进一层，才是每遇到一条有效数据就处理一次。`continue` 跳过当前这一轮，`break` 会结束所在的那层循环。

## 第 4 章　核心数据结构

### 4.1 列表里的第 5 轮去哪儿了？

`核心数据结构.py` 里，我记了五轮训练的损失值。最后一轮从 0.23 回升到了 0.35。

```python
loss_list = [
    0.56, 0.42, 0.3, 0.23, 0.35
]

print(loss_list[0])
print(loss_list[-1])
print(loss_list[1:4])

loss_list[0] = 0.58
print(loss_list[0])

loss_list.append(0.10)
loss_list.insert(0, 0.65)

loss_list.pop(0)
loss_list.remove(0.10)

print(len(loss_list))

for epoch, loss in enumerate(loss_list):
    print(
        f"第{epoch + 1}轮训练，"
        f"损失值为{loss}"
    )

loss_list.sort(reverse=True)
```

`loss_list[-1]` 取最后一项，`loss_list[1:4]` 取第 2 到第 4 项。把第一项改成 0.58 后，我又往列表两头各加了一个数。`pop(0)` 按下标取走开头的 0.65，`remove(0.10)` 按值删掉刚追加的 0.10，长度又回到 5。

我原先把降序排序写在了遍历前面，改完 `reverse=True` 的语法才发现，轮次跟着乱了。

![原本排在第 5 位的损失值 0.35，在降序排列后移到了第 3 位。](loss-order.svg)

`enumerate` 给出的是当前下标。排完序再加 1，得到的是损失值的排名。这里先按轮次打印，最后再练习排序。后面还要用原始顺序的话，就别对原列表做原地排序。

### 4.2 元组里的类别顺序

```python
model_input_size = (224, 224)
hyper_params = (0.001, 100, 32)
class_names = ("猫", "狗", "鸟", "鱼")

print(model_input_size[0])
print(class_names[1:3])
```

`hyper_params` 里的三个位置依次放学习率、迭代次数和批次大小。元组不允许直接给 `model_input_size[0]` 重新赋值。切片和列表一样，`class_names[1:3]` 取下标 1、2，结果是 `('狗', '鸟')`，取不到“鱼”。

### 4.3 字典里的模型配置和样本信息

```python
model_config = {
    "model_name": "GPT-6.3-Astra",
    "temperature": 0.7,
    "max_tokens": 1024,
    "stream": True,
    "top_p": 0.9
}

sample_info = {
    "sample_id": 1001,
    "image_path": (
        "./DATASET/TRAIN/1001.jpg"
    ),
    "label": 1,
    "confidence": 0.95
}

print(model_config["model_name"])
print(sample_info["confidence"])
print(model_config.get("temperature"))

model_config.pop("top_p")

for key, value in model_config.items():
    print(f"{key}：{value}")
```

样本编号的键要写成 `"sample_id"`。漏掉引号，Python 就去找一个叫 `sample_id` 的变量。这里没定义过它，会报 `NameError`。

删掉 `top_p` 后，再用 `model_config["top_p"]` 取值会报 `KeyError`，用 `model_config.get("top_p")` 则会拿到 `None`。用 `items()` 遍历时，这一项已经不在里面了。

### 4.4 集合去重

```python
raw_labels = [1, 0, 1, 2, 0, 2, 3, 1, 0]

unique_labels = set(raw_labels)
print(unique_labels)

unique_labels.add(4)

unique_labels.remove(4)

set1 = {1, 2, 3, 4}
set2 = {3, 4, 5, 6}
print(set1 & set2)
print(set1 | set2)
print(set1 - set2)
```

九个标签去重后剩下 0、1、2、3。把 4 加进去再删掉，集合又回到原来的内容。最后三行分别求交集、并集和差集。这里我最容易弄反的是差集，`set1 - set2` 留下 1 和 2，交换顺序就留下 5 和 6。

## 第 5 章　把轮数检查写进函数

在 `异常.py` 里，我把训练轮数的检查放在了 `train_model` 里。这样每次调用，都会先走一遍相同的判断。

```python
def train_model(epoch):
    """模型训练函数，校验参数合法性"""

    if epoch <= 0:
        raise ValueError(
            "迭代次数必须大于 0"
        )

    if epoch > 1000:
        raise ValueError(
            "迭代次数不能超过 1000"
        )

    print(f"开始训练，迭代次数：{epoch}")

try:
    train_model(-10)

except ValueError as e:
    print(f"训练失败：{e}")
```

定义时的 `epoch` 是形参，调用时传进去的 `-10` 是实参。第一个 `raise` 就让这次调用停了下来，外层捕获异常，打印“训练失败：迭代次数必须大于 0”。

把 `-10` 换成 100，函数会打印训练信息。这里没有写 `return`，正常执行到末尾，调用方拿到的是 `None`。到第 7 章，推理结果还要接着用，我就把它 `return` 出来了。

## 第 6 章　文件读写

### 6.1 两次训练结果怎么都留下来？

`python_file_io_6_2.py` 里，第一次训练的准确率是 95.2%，优化后是 96.8%。两次日志都写进 `train_log.txt`。

```python
with open(
    "train_log.txt", "w",
    encoding="utf-8"
) as f:
    f.write("模型训练日志\n")
    f.write("=========================\n")
    f.write("最终准确率：95.2%\n")

with open(
    "train_log.txt", "a",
    encoding="utf-8"
) as f:
    f.write("======================\n")
    f.write("模型优化后日志\n")
    f.write("最终准确率：96.8%\n")
    f.write("最终损失值：0.015\n")

with open(
    "train_log.txt", "r",
    encoding="utf-8"
) as f:
    print("一行一行读取文件：")

    for line in f:
        line_context = line.strip()
        if not line_context:
            continue
        print(line_context)
```

第一次用 `w`，文件存在就清空重写。第二次用 `a`，从末尾追加。读的时候先 `strip()`，原本只剩换行符的那一行就变成了空字符串，可以直接跳过。

整份日志一次读完用 `f.read()`，需要各行组成的列表用 `f.readlines()`。同一个文件里还练了复制 `test.jpg`，用 `rb` 读出字节，再用 `wb` 写进 `test_copy.jpg`，两次都不用传字符编码。

### 6.2 从四条 CSV 记录里筛选 VIP

```python
with open(
    "user_data.csv", "w",
    encoding="utf-8"
) as f:
    f.write(
        "user_id,age,click_count,is_vip\n"
    )

    f.write("1,20,100,True\n")
    f.write("2,25,200,False\n")
    f.write("3,30,150,True\n")
    f.write("4,35,300,False\n")

vip_user_list = []

with open(
    "user_data.csv", "r",
    encoding="utf-8"
) as f:
    header = next(f, None)

    for line in f:
        line = line.strip()

        if not line:
            continue

        (
            user_id, age,
            click_count, is_vip
        ) = line.split(",")

        if is_vip == "True":
            vip_user_list.append({
                "user_id": user_id,
                "age": age,
                "click_count": click_count
            })

print("VIP用户列表：", vip_user_list)
```

`next(f, None)` 读走表头，后面的循环从第一个用户开始。`split(",")` 拆出来的四个字段都是字符串，连年龄和点击量也是。

**为什么这里特意写了 `is_vip == "True"`？** 直接写 `if is_vip`，字符串 `"False"` 也有内容，四个人都会入选。按原来的判断，筛出来的是下面两位。

| 用户 ID | 年龄 | 点击量 |
| --- | ---: | ---: |
| 1 | 20 | 100 |
| 3 | 30 | 150 |

这四行的数据里，逗号只用来分隔字段。遇到字段本身带逗号的 CSV，就得考虑引号和转义规则了。

### 6.3 用 JSON 保存模型配置

```python
import json

model_config = {
    "model_name": "ResNet50",
    "input_size": [224, 224],
    "num_classes": 10,
    "epoch": 100,
    "learning_rate": 0.001,
    "batch_size": 32
}

with open(
    "model_config.json", "w",
    encoding="utf-8"
) as f:
    json.dump(
        model_config, f,
        ensure_ascii=False, indent=2
    )

with open(
    "model_config.json", "r",
    encoding="utf-8"
) as f:
    load_config = json.load(f)

print("加载的模型配置：")
print(f"模型名称：{load_config['model_name']}")
print(f"迭代次数：{load_config['epoch']}")
print(f"批次大小：{load_config['batch_size']}")
```

`dump` 把字典写进文件，`load` 再读回来。这里再打印一次，模型名是 `ResNet50`，迭代次数是 100，批次大小是 32。和前面 CSV 拆出来的 `"100"` 不同，这里的 `epoch` 读回来仍然是整数。

## 第 7 章　面向对象编程

### 7.1 训练 CNN，ResNet 会跟着变吗？

`面向对象.py` 里，我用同一个 `AImodel` 创建了两个对象。一个叫 `cnn_model`，另一个叫 `result_model`。这两个名字在后面调用时得对上。

```python
class AImodel:
    def __init__(
        self, model_name,
        num_classes, accuracy=0.0
    ):
        self.model_name = model_name
        self.num_classes = num_classes
        self.accuracy = accuracy
        self.is_trained = False

    def train(self, epoch, train_data):
        print(
            f"开始训练{self.model_name}模型，"
            f"迭代次数：{epoch}"
        )
        print(f"训练数据集大小：{len(train_data)}")

        self.is_trained = True
        self.accuracy = 0.95

    def predict(self, input_data):
        if not self.is_trained:
            raise Exception(
                "模型未训练，无法进行推理"
            )

        predict_result = {
            "input_data": input_data,
            "pred_label": 1,
            "confidence": 0.98
        }

        return predict_result


cnn_model = AImodel(
    model_name="CNN", num_classes=10
)

result_model = AImodel(
    model_name="ResNet",
    num_classes=100,
    accuracy=0.92
)

print(f"CNN模型名称：{cnn_model.model_name}")
print(f"ResNet模型准确率：{result_model.accuracy}")

train = [
    "样本1", "样本2", "样本3", "样本4"
]

cnn_model.train(
    epoch=100, train_data=train
)

input_data = "test_image.jpg"

result = cnn_model.predict(input_data)

print("模型推理结果：", result)
```

调用 `cnn_model.train(...)` 时，方法里的 `self` 指向 `cnn_model`。这一轮结束，CNN 的准确率变成了 0.95，ResNet 还是初始化时的 0.92。

![训练 CNN 后，只有 cnn_model 的训练状态和准确率发生了变化，ResNet 的属性保持原值。](model-state.svg)

我在这里把 `epoch` 和 `self.epoch` 混了。调用时传了 `epoch=100`，方法内部可以直接用 `epoch`。如果想在训练结束后再从对象里查轮数，还得先把它存成对象的属性。

`predict` 返回的字典里有输入文件名、预测标签 1 和置信度 0.98。这几个值是练习里写好的，程序没有读取图片。

### 7.2 子类重写 train

接着上面的类写。`LLModel` 多了一个 `max_tokens` 参数和一个 `chat` 方法。原来调用父类构造方法时传了没有定义的 `num_classes`，这个对话练习用不到分类数，先传 `None`。

```python
class LLModel(AImodel):
    def __init__(
        self, model_name,
        max_tokens, accuracy=0.0
    ):
        super().__init__(
            model_name,
            num_classes=None,
            accuracy=accuracy
        )

        self.max_tokens = max_tokens

    def chat(self, user_question):
        if not self.is_trained:
            raise Exception(
                "模型未训练"
            )

        print(f"用户问题：{user_question}")

        answer = (
            f"你好，关于{user_question}"
            "，我的回答是：xxx"
        )

        return answer

    def train(self, epoch, train_data):
        print(
            f"开始微调{self.model_name}大模型，"
            f"微调轮次：{epoch}"
        )
        print(f"微调语料数量：{len(train_data)}条")

        self.is_trained = True
        self.accuracy = 0.98


gpt_model = LLModel(
    model_name="GPT 6.3 Astra",
    max_tokens=1024
)

print(f"模型名称：{gpt_model.model_name}")

gpt_model.train(
    epoch=10,
    train_data=["语料1", "语料2", "语料3"]
)

answer = gpt_model.chat("Python 怎么学？")

print(f"模型回答：{answer}")
```

调用的都是 `train`，这次打印的是“开始微调”，传进去的是 3 条语料。子类重写了这个方法，执行结束后把自己的 `is_trained` 改为 `True`，接着才能调用 `chat`。回答里的 `xxx` 也是我自己留的占位符。

## 第 8 章　异常处理

### 8.1 哪一行会报错？

回到第 3 章的年龄输入。先把输入固定成 `"abc123"`，单独试试类型转换。

```python
try:
    num = int("abc123")
    print(f"转换后的数字：{num}")
except ValueError as e:
    print(f"数据转换失败，异常信息：{e}")
```

`int()` 抛出 `ValueError`，下一行就不执行了。`异常.py` 里另外几次尝试也可以对着看。

| 操作 | 对应异常 |
| --- | --- |
| 读不存在的 `no_exist.txt` | `FileNotFoundError` |
| 计算 `10 / 0` | `ZeroDivisionError` |
| 从只有三项的列表里取 `list_data[10]` | `IndexError` |

### 8.2 同样传入 None，为什么会有两种报错？

这里用的是 `异常.py` 里单独写的 `AIModel`。它的 `train()` 不接收训练轮数，`predict` 里多了一次输入检查。

```python
class AIModel:
    def __init__(self, model_name):
        self.model_name = model_name
        self.is_trained = False

    def train(self):
        self.is_trained = True
        print("模型训练完成")

    def predict(self, input_data):
        if not self.is_trained:
            raise Exception(
                "模型未训练，无法推理"
            )

        if input_data is None:
            raise ValueError(
                "输入数据不能为空"
            )

        return {
            "pred_label": 1,
            "confidence": 0.98
        }


model = AIModel("CNN")
model.train()

input_data = None

try:
    result = model.predict(input_data)
    print("推理结果：", result)
except ValueError as e:
    print(f"输入数据错误：{e}")
except Exception as e:
    print(f"模型推理失败：{e}")
else:
    print("模型推理成功，完成业务处理")
finally:
    print("推理流程结束，释放模型资源")
```

按现在的顺序，模型已经训练过了，传进来的数据是 `None`，所以先看到“输入数据错误”。把 `model.train()` 注释掉再跑，先遇到的就是“模型未训练”，连下面的输入检查都没走到。

训练后传入 `"test_image.jpg"`，才会执行 `else`。三次都会走到 `finally`。我在里面写了句“释放模型资源”，实际执行的只有 `print`。

## 第 9 章　生成器与异步请求

### 9.1 为什么要再建一个 gen2？

`异步同步.py` 的前两个函数都能给出五条训练数据。

```python
def get_all_data():
    data_list = []
    for i in range(1, 6):
        data_list.append(f"训练数据{i}")
    return data_list


def data_generate():
    for i in range(1, 6):
        yield f"训练数据{i}"


gen = data_generate()
print(gen)

for data in gen:
    print(f"正在处理：{data}")

gen2 = data_generate()
print(next(gen2))
print(next(gen2))
print(next(gen2))
```

`get_all_data()` 先把五条数据放进列表，再一次返回。调用 `data_generate()` 时拿到的是生成器，第一次 `next()` 才取到“训练数据1”。

上面的 `for` 已经把 `gen` 取完了。如果继续对它调用 `next(gen)`，会抛出 `StopIteration`。所以后面重新调用一次 `data_generate()`，用 `gen2` 从第一条开始取。

### 9.2 一次读 32 条，剩下的怎么办？

沿用第 6 章逐行读文件的写法。运行前，在当前工作目录准备一份 `load_corpus_generator.txt`，每行一条语料。

```python
def load_corpus_generator(
    corpus_file_path, batch_size=32
):
    batch = []

    with open(
        corpus_file_path, "r",
        encoding="utf-8"
    ) as f:
        for line in f:
            text = line.strip()
            if not text:
                continue

            batch.append(text)

            if len(batch) >= batch_size:
                yield batch
                batch = []

    if batch:
        yield batch


if __name__ == "__main__":
    corpus_generator = load_corpus_generator(
        "load_corpus_generator.txt"
    )

    for batch_ids, batch_data in enumerate(
        corpus_generator, start=1
    ):
        print(
            f"正在处理第 {batch_ids} 个批次，"
            f"数据量：{len(batch_data)}"
        )
```

凑够 32 条，`yield batch` 把这一批交出去。等外面再要下一批时，函数从暂停的地方继续执行，`batch = []` 给下一批换了个新列表。整个过程仍然是同步的。

**最后一个 `if batch` 得放在循环外。** 假设有 33 行有效语料，前 32 行在循环里交出去了，第 33 行得靠最后这两行才能拿到。只用 32 行来测，漏写了也看不出来。

![先交出 32 条，继续迭代后新建列表，循环外的 yield 交出剩下的第 33 条。](yield-batch.svg)

### 9.3 三个请求，怎么跑了 13 秒？

我让三个请求分别等 2 秒、3 秒和 4 秒。串行算下来 9 秒，并发等最慢的那个，差不多 4 秒。单独跑了遍原来的 `main()`，打印的是 **13.03 秒**。

回去看计时的位置就明白了。第一次 `await` 前记了开始时间，一直等到 `gather` 结束才停表。这里在两轮之间补了一个 `mid_time`。

```python
import asyncio
import time


async def ai_api_request(
    request_id, sleep_time
):
    print(f"请求 {request_id}：开始调用 AI 接口")

    await asyncio.sleep(sleep_time)

    print(
        f"请求 {request_id}：完成 AI 接口调用，"
        f"耗时 {sleep_time}s"
    )

    return f"请求 {request_id} 的返回结果"


async def main():
    start_time = time.time()

    await ai_api_request(1, 2)
    await ai_api_request(2, 3)
    await ai_api_request(3, 4)
    mid_time = time.time()

    results = await asyncio.gather(
        ai_api_request(1, 2),
        ai_api_request(2, 3),
        ai_api_request(3, 4)
    )

    end_time = time.time()

    print(
        f"串行：{mid_time - start_time:.2f}s"
    )
    print(
        f"并发：{end_time - mid_time:.2f}s"
    )
    print(
        f"耗时：{end_time - start_time:.2f}s"
    )
    print(
        "所有请求的返回结果：", results
    )


if __name__ == "__main__":
    asyncio.run(main())
```

![第一轮依次等待 2、3、4 秒，共 9 秒。第二轮同时等待，最长 4 秒。原计时器把两轮都算了进去。](waiting.svg)

第一轮，前一个请求结束才开始下一个。第二轮，三个协程一起交给 `asyncio.gather`，等待时间可以重叠。**计时器一共算进去了六次模拟调用，9 秒加 4 秒，正好对上。**

最后的 `results` 里却只有三条。前面三次 `await` 的返回值我都没接，只有第二轮的结果赋给了 `results`。

### 9.4 从三个模拟请求到十个问题

文件末尾的 `question_list` 里，我从“Python 是什么？”问到了“AI 模型怎么部署？”。把问题逐个传给 `call_ai_api`，再统一收结果。这里只摘录组织请求的部分，依赖原文件里的异步版 `call_ai_api` 和第三方库 `aiohttp`。

```python
import asyncio
import aiohttp


async def batch_call_ai(question_list):
    async with aiohttp.ClientSession() as session:
        tasks = []
        for idx, question in enumerate(
            question_list
        ):
            task = call_ai_api(
                session, question,
                request_id=idx + 1
            )
            tasks.append(task)

        results = await asyncio.gather(
            *tasks
        )

        return results
```

原来创建会话时少写了 `async`。这十个请求共用一个会话，在 `async with` 里面等它们完成。`enumerate` 从 0 开始，所以第一个问题的 `request_id` 是 1。`*tasks` 把列表展开，和上一节把三个协程逐个传给 `gather` 是一个意思。

再看 `call_ai_api` 的返回值。成功时有 `answer` 和 `cost_time`，捕获到异常时有 `error`，两边都保留了 `request_id` 和 `question`。打印时先看有没有 `error`，就知道该输出回答还是失败原因。上面的 13.03 秒只计了 `sleep` 模拟的等待。

## 第 10 章　练习题与参考答案

下面七道题都从前面的练习里挑。每次只改一处，先猜输出，再展开答案。每份代码都能单独保存成 `.py` 文件，第 6 题还需要一份文本语料。

### 10.1 耗时只差 1 毫秒，能上线吗？

固定 `model_accuracy = 0.95`，分别把 `inference_time` 设成 100 和 99 毫秒。两次的准确率评级和上线结论各是什么？再把准确率改成 0.92，哪一个条件会先拦住它？

{{< accordion mode="multiple" >}}
{{< accordionItem title="参考答案与完整代码" >}}

**100 毫秒时输出“优秀”和“模型不满足上线条件”。99 毫秒时输出“优秀”和“模型满足上线条件”。** 评级只看准确率，耗时判断用的是严格小于。换成 0.92，评级变为“合格”，`is_accuracy_ok` 为假，两个耗时都不能通过。

```python
model_accuracy = 0.95
inference_time = 100  # 第二次改成 99

if model_accuracy >= 0.95:
    print("优秀")
elif model_accuracy >= 0.85:
    print("合格")
else:
    print("不合格")

is_accuracy_ok = model_accuracy >= 0.95
is_speed_ok = inference_time < 100

if is_accuracy_ok and is_speed_ok:
    print("模型满足上线条件")
else:
    print("模型不满足上线条件")
```

{{< /accordionItem >}}
{{< /accordion >}}

### 10.2 第 5 轮的损失值是多少？

把第一轮的损失改为 0.58，保留另外四轮的数据。先按训练顺序打印每轮的损失，再把 `sort` 挪到 `for` 前面跑一次。两次最后一行各是什么？第 5 轮的数据去了哪里？

{{< accordion mode="multiple" >}}
{{< accordionItem title="参考答案与完整代码" >}}

**第一次末行是“第5轮训练，损失值为0.35”，第二次变成“第5轮训练，损失值为0.23”。** 降序以后依次是 0.58、0.42、0.35、0.3、0.23。原来第 5 轮的 0.35 排到了第三位，`enumerate` 只会按眼下的顺序编号。

```python
loss_list = [
    0.56, 0.42, 0.3, 0.23, 0.35
]

loss_list[0] = 0.58

for epoch, loss in enumerate(loss_list):
    print(
        f"第{epoch + 1}轮训练，"
        f"损失值为{loss}"
    )

loss_list.sort(reverse=True)
```

{{< /accordionItem >}}
{{< /accordion >}}

### 10.3 迭代次数的两个边界怎么算？

调用 `train_model`，分别传入 -10、0、1、1000、1001。哪几次会打印“开始训练”？另外几次会被哪个判断拦下？

{{< accordion mode="multiple" >}}
{{< accordionItem title="参考答案与完整代码" >}}

**1 和 1000 都能开始训练。** -10 和 0 打印“训练失败：迭代次数必须大于 0”，1001 打印“训练失败：迭代次数不能超过 1000”。把原来的一次调用放进循环，每次单独捕获异常，第一组失败后还能继续检查后四组。

```python
def train_model(epoch):
    """模型训练函数，校验参数合法性"""

    if epoch <= 0:
        raise ValueError(
            "迭代次数必须大于 0"
        )

    if epoch > 1000:
        raise ValueError(
            "迭代次数不能超过 1000"
        )

    print(f"开始训练，迭代次数：{epoch}")


for epoch in [-10, 0, 1, 1000, 1001]:
    try:
        train_model(epoch)
    except ValueError as e:
        print(f"训练失败：{e}")
```

{{< /accordionItem >}}
{{< /accordion >}}

### 10.4 四条记录里，谁是 VIP？

按第 6 章的四条数据写出 `user_data.csv`，跳过表头，保留 VIP 的用户编号、年龄和点击量。把 `if is_vip == "True"` 改成 `if is_vip` 后会多出谁？这段会写入同名文件，请在空的练习目录里运行。

{{< accordion mode="multiple" >}}
{{< accordionItem title="参考答案与完整代码" >}}

**原来选中 1 号和 3 号，改完又多了 2 号和 4 号。** 原结果中两位用户的年龄分别是 20 和 30，点击量分别是 100 和 150。`split` 返回字符串，`"False"` 长度是 5，放进 `if` 里同样成立。

```python
with open(
    "user_data.csv", "w",
    encoding="utf-8"
) as f:
    f.write(
        "user_id,age,click_count,is_vip\n"
    )

    f.write("1,20,100,True\n")
    f.write("2,25,200,False\n")
    f.write("3,30,150,True\n")
    f.write("4,35,300,False\n")

vip_user_list = []

with open(
    "user_data.csv", "r",
    encoding="utf-8"
) as f:
    header = next(f, None)

    for line in f:
        line = line.strip()

        if not line:
            continue

        (
            user_id, age,
            click_count, is_vip
        ) = line.split(",")

        if is_vip == "True":
            vip_user_list.append({
                "user_id": user_id,
                "age": age,
                "click_count": click_count
            })

print("VIP用户列表：", vip_user_list)
```

{{< /accordionItem >}}
{{< /accordion >}}

### 10.5 模型没训练，输入又是空，先报哪个错？

用 `AIModel("CNN")` 做三次独立测试。第一次不训练就传 `None`，第二次训练后传 `None`，第三次训练后传 `"test_image.jpg"`。分别走哪个分支？`finally` 执行了几次？

{{< accordion mode="multiple" >}}
{{< accordionItem title="参考答案与完整代码" >}}

**依次走 `except Exception`、`except ValueError` 和 `else`，`finally` 一共执行三次。** 第一次先报“模型未训练，无法推理”，第二次报“输入数据不能为空”。第三次拿到标签 1 和置信度 0.98，随后打印“模型推理成功，完成业务处理”。

```python
class AIModel:
    def __init__(self, model_name):
        self.model_name = model_name
        self.is_trained = False

    def train(self):
        self.is_trained = True
        print("模型训练完成")

    def predict(self, input_data):
        if not self.is_trained:
            raise Exception(
                "模型未训练，无法推理"
            )

        if input_data is None:
            raise ValueError(
                "输入数据不能为空"
            )

        return {
            "pred_label": 1,
            "confidence": 0.98
        }


model = AIModel("CNN")
# 第一次注释掉，后两次保留
model.train()

# 第三次改成 "test_image.jpg"
input_data = None

try:
    result = model.predict(input_data)
    print("推理结果：", result)
except ValueError as e:
    print(f"输入数据错误：{e}")
except Exception as e:
    print(f"模型推理失败：{e}")
else:
    print("模型推理成功，完成业务处理")
finally:
    print("推理流程结束，释放模型资源")
```

{{< /accordionItem >}}
{{< /accordion >}}

### 10.6 33 行有效语料会分成几批？

在当前目录准备 `load_corpus_generator.txt`，每行写一条语料，从“训练数据1”写到“训练数据33”。批次大小设为 32。中间插入一个空行，输出会变吗？再去掉循环外的 `if batch` 和它下面的 `yield batch`，会少哪一条？

{{< accordion mode="multiple" >}}
{{< accordionItem title="参考答案与完整代码" >}}

**第一批 32 条，第二批 1 条。** 空行在 `strip()` 后被 `continue` 跳过，不占批次。最后一条“训练数据33”进了新列表，没凑满 32 条就到文件末尾了。去掉最后两行，只能看到第一批。

```python
def load_corpus_generator(
    corpus_file_path, batch_size=32
):
    batch = []

    with open(
        corpus_file_path, "r",
        encoding="utf-8"
    ) as f:
        for line in f:
            text = line.strip()
            if not text:
                continue

            batch.append(text)

            if len(batch) >= batch_size:
                yield batch
                batch = []

    if batch:
        yield batch


if __name__ == "__main__":
    corpus_generator = load_corpus_generator(
        "load_corpus_generator.txt"
    )

    for batch_ids, batch_data in enumerate(
        corpus_generator, start=1
    ):
        print(
            f"正在处理第 {batch_ids} 个批次，"
            f"数据量：{len(batch_data)}"
        )
```

{{< /accordionItem >}}
{{< /accordion >}}

### 10.7 只跑并发，返回结果会少一半吗？

沿用 2、3、4 秒的三次等待。保留 `asyncio.gather`，去掉前面三次单独的 `await`。先猜总耗时、开始调用的日志条数和 `results` 的长度，再与第 9 章对照。

{{< accordion mode="multiple" >}}
{{< accordionItem title="参考答案与完整代码" >}}

**大约 4 秒，3 条开始日志，3 个返回结果。** 第 9 章跑了两轮，串行那一轮的返回值没有保存。去掉那一轮，等待时间少了约 9 秒，`results` 里仍然按编号放着请求 1、2、3 的结果。

```python
import asyncio
import time


async def ai_api_request(
    request_id, sleep_time
):
    print(f"请求 {request_id}：开始调用 AI 接口")

    await asyncio.sleep(sleep_time)

    print(
        f"请求 {request_id}：完成 AI 接口调用，"
        f"耗时 {sleep_time}s"
    )

    return f"请求 {request_id} 的返回结果"


async def main():
    start_time = time.time()

    results = await asyncio.gather(
        ai_api_request(1, 2),
        ai_api_request(2, 3),
        ai_api_request(3, 4)
    )

    end_time = time.time()

    print(
        f"耗时：{end_time - start_time:.2f}s"
    )
    print(
        "所有请求的返回结果：", results
    )


if __name__ == "__main__":
    asyncio.run(main())
```

{{< /accordionItem >}}
{{< /accordion >}}

最后这一题，我会把两次运行的日志放在一起看。光看 `results`，两次运行一模一样。往上翻一翻“开始调用 AI 接口”这行日志，一次打印了六遍，一次只打印了三遍。
