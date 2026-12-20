# 项目文档

- [产品设计](../DESIGN.md)记录目标体验与成功标准。
- [项目约定](../AGENTS.local.md)记录开发与验证规则。

## 实现约定

插件在 `conversation.composer.dock` 注册一个仅处理主对话的组件。
该插槽只随已激活的输入框挂载，因此新建会话首页的输入框不受影响。

收起状态直接挂在宿主稳定的 DOM 标记上：

| 标记 | 作用 |
| --- | --- |
| `data-composer-seat` | 写入 `data-dsh-mcc-state`、`data-dsh-mcc-clip` 和按钮定位变量 |
| `data-composer-card` | 展开时保留交互，收起时淡出、缩放并移出焦点顺序 |
| `data-composer-dock` | 上下文读数等停靠内容保持可点击 |
| `data-composer-seat` 到卡片之间的包装层 | 设置 `data-dsh-mcc-shell`，让空白处点击落到蒙版或座位本身 |
| 最外层非 `display: contents` 包装层 | 设置 `data-dsh-mcc-stack`，用测得的 `max-height` 过渡折叠高度 |

圆形按钮通过 portal 挂到座位上，使用 `position: absolute` 与 `--dsh-mcc-bottom` 定位；
水平位置按原生输入框左右留白和最大宽度计算。
尺寸、图标、颜色和圆角复用原生工具栏样式与主题 token。
蒙版通过 portal 挂到 `document.body`，`position: fixed; inset: 0; z-index: 8`，位于 `z-index: 9` 的输入框座位之下。

组件卸载或插件停用时移除全部属性、样式变量和 portal，并清除定时器。
停用后输入框恢复原生高度和交互。

## 验证

在 DSH `0.3.0-rc.4` 的一次性 Web profile 中，使用本地模型夹具完成一轮对话后验证：

- 390×844、320×700 与 1440×900 视口，浅色与深色主题下，收起按钮均为 32×32px，并与展开后的原生加号按钮位置重合。
- 点击按钮展开时，座位高度从 0 过渡到完整高度；点击蒙版时反向过渡。
  展开后蒙版覆盖视口且 `z-index: 8`，点击卡片内部不会收起。
- 收起前输入的草稿在再次展开后保留；停用插件后不残留蒙版、按钮、样式或 DOM 标记。
- 页面没有 console 错误或未捕获异常。

升级 DSH 后需复核：输入框状态标记、插槽挂载时机、加号按钮尺寸/位置、蒙版层叠和停用清理。
