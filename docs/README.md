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
| 最外层非 `display: contents` 包装层 | 设置 `data-dsh-mcc-stack`，用测得的 `max-height` 过渡折叠高度 |

圆形按钮通过 portal 挂到座位上，使用 `position: absolute` 与 `--dsh-mcc-bottom` 定位；
水平位置按原生输入框左右留白和最大宽度计算。
尺寸、图标、颜色和圆角复用原生工具栏样式与主题 token。
座位在插件启用时保留 `calc(32px + --dsh-mcc-bottom)` 的最小高度，收起后按钮正好顶在座位顶部，滚动内容停在座位上方。

蒙版通过 portal 挂到 `[data-conversation-scroll]`，`position: fixed; inset: 0; z-index: 8`，
位于 `z-index: 9` 的输入框座位之下。
蒙版不接收指针事件，以保证展开时滚轮和触摸滚动仍作用于对话滚动区；点击收起由 `document` 的捕获阶段 click 监听完成：
点击输入框卡片、`conversation.input.dock`、菜单/弹层或输入区内的交互控件时放行，其余点击阻止默认行为并收起。
`Escape` 在弹出菜单或模态弹窗打开时交给宿主处理，否则收起输入框。

展开时显示输入框卡片并把焦点交给 `[data-composer-input]`；
收起时给输入框栈加 `visibility: hidden` 和 `pointer-events: none`，使其退出 Tab 顺序和无障碍树，
并在原焦点位于座位内时把焦点还给圆形按钮。
聚焦时不传 `preventScroll`，让浏览器像原生点按输入框一样把编辑器滚入可视区域；
展开期间监听 `visualViewport` 的 `resize` / `scroll`，
按 `innerHeight - (visualViewport.offsetTop + visualViewport.height)` 得到的未覆盖高度临时抬升座位，
并在浏览器平移可视区域或键盘关闭时把偏移量降回 0。
圆形按钮使用 44px 透明按钮盒，内部 32px 圆面保持原生加号外观。

组件卸载或插件停用时移除全部属性、样式变量和 portal，并清除定时器。
停用后输入框恢复原生高度和交互。

## 验证

在 DSH `0.3.0-rc.4` 的一次性 Web profile 中，使用本地模型夹具完成一轮对话后验证：

- 390×844、320×700 与 1440×900 视口，浅色与深色主题下，收起按钮均为 32×32px，并与展开后的原生加号按钮位置重合。
- 点击按钮展开时，座位高度从 70px 过渡到完整高度；点击蒙版时反向过渡。
  展开后蒙版覆盖视口且 `z-index: 8`，点击卡片内部不会收起。
- 展开时可用滚轮和触摸滚动长对话；点击会话消息或消息操作按钮会收起输入框且不执行其点击，
  注入 `conversation.input.dock` 的按钮可正常点击且不会收起。
- 展开后焦点进入编辑器；按 `Escape` 收起后焦点回到圆形按钮；在圆形按钮上按 `Enter` 可再次展开并聚焦编辑器。
  桌面悬停圆形按钮会显示“Expand message field”提示。
- 模拟 `visualViewport` 高度从 844px 收缩到 500px 时，座位底部抬升到 500px；
  再把 `offsetTop` 设为 344px 模拟浏览器平移，座位的内联 `bottom` 自动清除并回到 844px。
  圆形按钮的可点击盒为 44×44px，内部圆面仍为 32×32px 并与原生加号重合。
- 长对话滚动到底时，最后一条消息底部位于收起按钮上方；收起状态下输入区栈为 `visibility: hidden`。
- 收起前输入的草稿在再次展开后保留；附件与编辑器同样保持挂载（本次未单独实机验证附件）。
  停用插件后不残留蒙版、按钮、样式或 DOM 标记。
- 页面没有 console 错误或未捕获异常。

真实 iOS 软键盘的出现与平移动画仍需在手机上复核；本次只在无头 Chrome 中模拟了 `visualViewport` 几何变化。
升级 DSH 后需复核：输入框状态标记、插槽挂载时机、加号按钮尺寸/位置、蒙版层叠、键盘抬升和停用清理。
