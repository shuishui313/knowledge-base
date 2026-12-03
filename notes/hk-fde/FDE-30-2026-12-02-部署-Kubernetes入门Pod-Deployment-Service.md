# Kubernetes 入门：Pod、Deployment、Service，用 FDE 视角看

**FDE-30** · **2026-12-02** · Day 30 · **主题板块** 部署 · **难度** 入门

## 场景：「再开几个 docker run 不就行了？」
上一课把交付单位钉成镜像，见 [FDE-29](FDE-29-2026-12-01-部署-Docker镜像容器为什么交付离不开它.md)。管理处测试机上，已经能用同一份镜像拉起报修助手。这周值班同事要自己打电话试改约。助手和识别如果分成两个容器，试跑中途有一个挂了，不能每次都找你 SSH 再启动；入口也不该今天是这台机器的某个端口，明天又换一个。

有人说：「再开几个 `docker run` 就行。」也有人说：「IT 测试环境已经是 Kubernetes，直接丢上去。」从这一课起，要把「多份容器怎么保持你声明的状态、别人怎么稳定找到它」讲清楚。你交的不只是镜像，还要说清：跑几份、挂了谁拉起来、调用方找哪个名字。

## 概念

### 为什么只靠手动启动不够
在一台测试机上亲手启动容器，人还在还能救急。人一走，进程挂了就没人管；要换新镜像，往往得先停再起，中间助手不可用；容器一重建，地址也可能变，调用方还要改一回。

Kubernetes 要解决的，不是再发明一种容器，而是：你声明期望状态（跑哪份镜像、几份、怎样被访问），由集群去逼近这个状态。

不必这周就自建一套集群。客户已经有测试集群时，用他们的集群说话；只有一台测试机时，用 Docker Compose 先跑通也可以。本课要能讲清的，是三个最常用的对象。

### Pod
Pod 是 Kubernetes 里最小的可部署单位。一个 Pod 里可以有一个或多个容器，它们共享网络和部分存储，一起创建、一起消失。对报修助手来说，常见是应用一个 Pod、识别一个 Pod，而不是把职责不同的进程硬塞进同一个 Pod。

关键点：Pod 会消失。它被调度到某台机器（Node）上，有自己的集群内地址；一旦重建，地址就换了。不要把 Pod 当成可以 SSH 进去长期养护的服务器，也不要在里面打补丁当新版本——上一课对容器的约定，在这里同样成立。

### Deployment
你很少直接「收养」某一个 Pod。通常声明的是 Deployment：要用哪份镜像、跑几份副本，以及换版本时怎么替换。

集群会尽量让实际运行的 Pod 数量等于你声明的数量。某一个挂了，会再拉起一个新的。换版本时，按策略用新镜像起新 Pod，再逐步撤掉旧的（滚动更新），而不是先把全部停掉再祈祷一次成功。

要注意：新 Pod 起来，不等于正在进行的那通电话会自动接上。自愈的是「服务还在」，不是「这一通电话从断点继续」。

Deployment 管的是「应用应该保持怎样」，不是「这一次碰巧还活着的那个容器」。

### Service
因为 Pod 会换、地址会变，调用方不能写死某一个 Pod。Service 在一群 Pod 前面提供稳定的名称和端口：集群内可以用一个不变的名字找到它，流量会被转到当前可用的 Pod。

可以这么记：Pod 是这一次实际在跑的实例，Deployment 是你对「要有几份、用哪一版」的声明，Service 是别人找到它们的那扇门。门牌号不变，门后的实例可以换。

Ingress、Helm、有状态存储先不展开。本课能讲清这三件，并且知道什么时候还不必上集群，就够用了。

### 会在哪里坏
- 把 Pod 当宠物服务器：进去改配置、装工具，然后说「已经部署好了」。Pod 一重建，改动就没了。
- 只用裸 Pod、不写 Deployment：挂了不会按你的声明自动回来，滚动更新也没有着落。
- Service 的标签和 Pod 对不上，看起来「已经有个入口」，流量却到不了助手；或者把某台机器当天的临时端口，当成对外合同地址。
- 客户只有一台测试机，却把「先上完整 Kubernetes 平台」写成这一周的范围。
- 仍然用 `latest` 拉镜像：滚动更新时，说不清新起来的是不是演示那一版。见 [FDE-29](FDE-29-2026-12-01-部署-Docker镜像容器为什么交付离不开它.md)。

```mermaid
flowchart TD
  A[镜像：标签或摘要] --> B[Deployment：哪份镜像、几份副本]
  B --> C[Pod：这一次在跑的实例]
  B --> D[另一个 Pod]
  E[Service：稳定的名称和端口] --> C
  E --> D
  F[调用方：值班入口或识别去找助手] --> E
  C --> G{Pod 挂了或要换版?}
  G -->|是| H[Deployment 再拉起或滚动换成新 Pod]
  G -->|不要| I[不要 SSH 进这个 Pod 改完就算发布]
```

## 香港落地例子
继续用虚构的物业报修助手。测试机上已经能用上一课的镜像拉起服务。管理处希望值班同事这周自己打电话试改约：「WO-3184 改到星期日晚上」仍要被拒绝，写入前仍要口头确认。见 [FDE-28](FDE-28-2026-11-30-LLM应用-语音对话式AI与粤语场景.md) 与 [FDE-29](FDE-29-2026-12-01-部署-Docker镜像容器为什么交付离不开它.md)。

如果 IT 已经有测试集群，这一周可以这样交：

- 助手和识别分成两个 Deployment，各自写明镜像标签（更好是摘要）和副本数。试跑阶段副本先按「挂了一个还能继续试」来定，不要为了听起来像生产，一上来就要很多份。
- 给助手（以及识别，如果助手要调用它）各做一个 Service，用稳定的名字访问，不把某一个 Pod 的地址写进配置。
- 密钥和工单系统凭证仍从外部注入，不写进镜像，也不写进会进仓库的清单明文里。
- 换一版修复时走滚动更新：新 Pod 起来、验收还过，再撤旧的。不要在已经在跑的 Pod 里「先改一行给值班同事试」。
- 交接说明里写：哪两个 Deployment、哪个 Service 名字、哪份镜像、副本数怎么改、挂了之后预期是什么。要写明：通话中途识别挂了，这通可能失败，但下一次呼叫应能再打通，而不是整晚没有服务。

如果他们只有一台测试机、还没有集群：这一周仍可用 Compose 把同一组镜像和启动顺序跑通，把「几份、哪个名字、挂了怎么起来」写成期望状态。不把「先搭一套 Kubernetes」当成这一周的交付。等有集群时，再把同一份镜像和同一套期望搬过去。

验收就看这几件：调用方找的是 Service 名字，不是某个会变的 Pod 地址；人为停掉一个 Pod 后，会按声明再拉起，并且用的还是同一份镜像；换版本走的是新镜像，不是容器里的手工补丁；没有把「已有集群」理解成这一周要交付完整的平台和网关。

四类雇主的差异（对照即可）：

| 雇主类型 | 这件事上的侧重点 |
|----------|------------------|
| AI 原生 / 产品公司 | 概念验证可以先在单机 Compose 上跑通；若客户或自己的环境已经是集群，交接物就是清单加镜像标签，而不是你手工起的几个容器 |
| 大厂云与平台 | 他们多半会谈到托管集群（例如 EKS、GKE、AKS 一类）。你要能讲清 Deployment 和 Service，不必装成自己搭建了控制面；副本和对外入口按他们的规范，不要自己加一套 |
| 咨询与系统集成 | 客户签的是「声明了几份、哪一版、入口叫什么，挂了能按声明恢复」，不是「我在那台机上手动启动过」 |
| 甲方企业内部（如银行、保险、地产） | 测试集群、镜像仓库和网络策略往往已经有清单。和他们的平台团队对齐拉取与命名，不要这周去当集群管理员；交付单位仍然是镜像加声明，不是在某台机器上现场装一套 |

## 面试怎么说
**题目**（公开面经里的常见问法类型）：「Pod、Deployment 和 Service 有什么区别？为什么不直接用 Docker？」也常接着问：「怎么把一个服务放到 Kubernetes 里？」

**答题思路**：先区分三个对象，再说明声明的是期望状态，最后落到镜像标签、密钥仍在外面，以及没有集群时不必先上平台。

**可以这样说**：

> "Docker gives me a reproducible image; Kubernetes is how I declare the desired state when that image has to stay running and stay reachable. A Pod is the smallest deployable unit: one or more containers that are scheduled together and go away together. I don't treat a Pod like a pet server, and I don't patch one and call that a release — same rule as not patching a running container. A Deployment is the declaration: which image, how many replicas, and how a new version is rolled out. If a Pod dies, the Deployment starts another; a new Pod coming up does not resume an in-flight request, but the service is supposed to be there for the next one. A Service is the stable front door, because Pod IPs change. The caller uses the Service name, not a particular Pod. If the client already has a cluster, I hand over the manifests plus the same image tag we demoed, with secrets injected at runtime. If they only have one test box this week, Compose can run the same images; I don't invent a Kubernetes platform just to make the handover sound cloud-native."

用客户习惯的语言（粤语或普通话）先讲「声明要几份、哪一版、入口叫什么，不要认准某一个还活着的容器」；用英文把 Pod、Deployment、Service 的分工，以及镜像标签和密钥边界，写进交接说明。

## 小练习
用 15 分钟，只针对「值班同事这周稳定试改约」这件事，列一张三栏表：

1. 哪些工作负载写成 Deployment（镜像标签、副本数）。
2. 哪些做成 Service（谁来调用、名字是什么）。
3. 一个 Pod 挂了之后，期望发生什么、不期望发生什么。

再补三行：如果只有一台测试机、还没有集群，这一周交什么；如果有人想 SSH 进 Pod「先改一行再给值班同事试」，你怎么回；换新镜像时，怎样确认新起来的还是演示那一版，而不是 `latest`。

写完后对照：有没有把「已经 docker run 起来」当成 Deployment；有没有把某个 Pod 的地址写成入口；有没有把「上 Kubernetes」本身当成这一周的范围。

## 一句话带走
**声明的是期望状态，不是某一个还活着的容器。** Pod 会换；Deployment 管份数和版本；Service 是稳定的门口。没有集群，不必这一周先搭平台。

## 自测
1. Pod、Deployment、Service 各是什么？为什么在测试机上亲手 `docker run` 几个容器，常常还不能算已经用期望状态完成交付？
2. 你在一家大厂云与平台做 FDE，客户说「我们有托管的 Kubernetes，你把应用丢进集群就行，副本先开很多份，再挂上完整的对外入口和监控」。和本课在管理处测试环境相比，这一周你承诺什么、不承诺什么？

先用自己的话写两三句，再打开答案。

<details>
<summary>参考答案</summary>

**第 1 题**：Pod 是最小可部署单位，里面的容器一起调度、一起消失，重建后地址会变。Deployment 是对「哪份镜像、几份副本、怎么换版」的声明，某一个 Pod 挂了会再拉起新的。Service 在 Pod 前面提供稳定的名称和端口，调用方不写死某一个实例。亲手 `docker run` 只说明这一次在这台机器上起来了：挂了要人再启动，地址可能变，也没有一份可交接的声明。交付要能对上镜像、份数和入口名字，并且按这份声明恢复，而不是「我启动过」。

**第 2 题**：客户已有托管集群，不等于这一周的范围变成「随便丢进去，再加很多副本、完整网关和监控」。承诺的是：按他们已有的规范和仓库，用同一份可核对的镜像交出 Deployment 和 Service；密钥仍从外部注入；副本先按试跑和他们的惯例来定；入口用他们现成的方式，而不是另做一套。不承诺把副本数开到「听起来像生产」却说不清依据，也不把完整的对外入口和监控平台当成这一周新做的交付。「丢进集群」不是版本本身，清单和镜像标签（或摘要）才是。

</details>

## 延伸观看
- [Kubernetes Explained in 100 Seconds](https://www.youtube.com/watch?v=PziYflu8cB8)（Fireship）：用很短的时间建立集群、节点、Pod 和「用 YAML 声明期望状态」的直觉。看完对照本课的三个对象即可，不必跟着搭集群。
- [Kubernetes Explained](https://www.youtube.com/watch?v=aSrqRSk43lY)（Sai Vennam / IBM）：从一次部署讲 Pod 怎样变成可伸缩的工作负载，以及 Service 为什么要用稳定地址对到会变化的 Pod。用来把三个对象连起来看，不必绑定某一家托管集群。

系列：上一篇 · [Docker：镜像、容器，为什么交付离不开它](FDE-29-2026-12-01-部署-Docker镜像容器为什么交付离不开它.md) · 下一篇 · [Linux 排障常用命令：先看现场，再动手](FDE-31-2026-12-03-部署-Linux排障常用命令.md) · [回到索引](README.md)
