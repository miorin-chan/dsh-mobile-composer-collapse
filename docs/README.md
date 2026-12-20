# 项目文档

- [产品设计](../DESIGN.md)记录目标体验与成功标准。
- [项目约定](../AGENTS.local.md)记录开发与验证规则。

## 实现约定

插件在 `conversation.composer.dock` 注册一个仅处理主对话的组件。
该插槽只随已激活的输入框挂载，因此新建会话首页的输入框不受影响。

收起状态直接挂在宿主稳定的 DOM 标记上：

| 标记 | 作用 |
| --- | --- |
| `data-composer-seat` | 写入 `data-dsh-mcc-state`、`data-dsh-mcc-clip` 和预览定位变量 |
| `data-composer-card` 与 `conversation.input.dock` 内的顶层块 | 设置 `data-dsh-mcc-collapsible` 和各自的 `--dsh-mcc-height`，用测得的 `max-height` 过渡折叠高度、淡出并移出焦点顺序 |
| 最外层非 `display: contents` 包装层 | 设置 `data-dsh-mcc-stack`，收起时移除其上下的 `gap` |
| `data-composer-dock` | 最下方的状态条，不参与折叠，收起时保持可见和可交互 |
| `data-conversation-scroll` | 软键盘占用视口底部时写入 `data-dsh-mcc-keyboard` 和 `--dsh-mcc-keyboard-inset`，临时缩短滚动区 |
| `.dsh-mcc-preview` | 插件通过 portal 挂到座位上的 40px 单行输入预览按钮 |

预览通过 portal 挂到座位上，使用 `position: absolute`、`--dsh-mcc-bottom` 和原生卡片的侧留白/最大宽度变量定位：
左右边界取 `max(侧留白, (100% - 卡片最大宽度) / 2)`，底边为 `calc(--dsh-mcc-bottom - 8px)`，与原生输入卡片底边重合。
预览沿用原生卡片的底色、阴影和 placeholder 颜色 token，但收成 40px 高的单行胶囊（20px 圆角、14px 字号、
20px 行高），右侧放置 14px 的原生 `IconChevronUpOutlineMedium` 展开提示。
placeholder 文本读取 `[data-composer-input]` 的 `data-placeholder`，收起时观察该属性变化并同步预览文案。
座位在插件启用时保留预览高度加底边偏移的最小高度（默认 40px + 30px = 70px），
并用 `justify-content: flex-end` 把剩余内容贴底，状态条留在底部，滚动内容停在预览上方。

蒙版通过 portal 挂到 `[data-conversation-scroll]`，`position: fixed; inset: 0; z-index: 8`，
位于 `z-index: 9` 的输入框座位之下。
蒙版不接收指针事件，以保证展开时滚轮和触摸滚动仍作用于对话滚动区；点击收起由 `document` 的捕获阶段 click 监听完成：
点击输入框卡片、`conversation.input.dock`、菜单/弹层或输入区内的交互控件时放行，其余点击阻止默认行为并收起。
`Escape` 在弹出菜单、列表或弹窗打开时交给宿主处理，否则收起输入框。

展开时显示输入框卡片并把焦点交给 `[data-composer-input]`；
收起时给输入卡片和上方输入区控件加 `visibility: hidden` 和 `pointer-events: none`，
使其退出 Tab 顺序和无障碍树，并在原焦点位于座位内时把焦点还给预览按钮。
聚焦时不传 `preventScroll`，让浏览器像原生点按输入框一样把编辑器滚入可视区域；
展开期间监听 `visualViewport` 的 `resize` / `scroll`、窗口 `resize` 和滚动区的 `ResizeObserver`，
按 `innerHeight - (visualViewport.offsetTop + visualViewport.height)` 得到的未覆盖高度给 `[data-conversation-scroll]`
设置 `data-dsh-mcc-keyboard` 与 `--dsh-mcc-keyboard-inset`，再用 `max-height: calc(100% - inset)` 缩短对话滚动区。
这样输入框和消息区底边一起上移到键盘上方，而不是只抬起座位盖住消息。
滚动区高度变化前后按“距底部距离”重新写入 `scrollTop`：原本贴底时保持贴底，阅读中间位置时随视口底边上移相同距离。
浏览器平移可视区域、关闭键盘或收起输入框时，inset 回到 0；直接缩小布局视口时滚动区随布局缩短，恢复后滚动位置回到原处。
预览是原生外观的按钮：展开时淡出并禁用指针，收起时淡入；聚焦时显示主题焦点环。

组件卸载或插件停用时移除全部属性、样式变量和 portal，并清除定时器。
停用后输入框恢复原生高度和交互。

## 验证

在 DSH `0.3.0-rc.4` 的一次性 Web profile 中，使用本地模型夹具完成一轮对话后验证：

- 390×844 浅色下收起预览为 351×40px（x=16，y=774，底边 y=814），与展开后的原生输入卡片同宽、左右边界和底边完全一致；
  圆角 20px、底色与阴影和原生卡片一致，placeholder 为 14px／20px、位于卡片内 x=30 的单行省略文本，
  右侧 14px 向上箭头位于 x=341..355；预览文本等于原生 placeholder 文案（有草稿时仍显示 placeholder），页面没有横向溢出。
- 320×700 深色下预览为 281×40px（x=16，y=630，底边 y=670），状态条紧跟其下（y=670..696）；深色底色、
  阴影与 placeholder 颜色取自同一组主题 token；1440×900 浅色下预览为 774.42×40px（x=326.59，底边 y=870），
  与原生卡片的 774.39px 宽、x=326.61 在布局取整误差内对齐。
- 收起时座位高 70px，输入卡片 `visibility: hidden`，页面仍显示状态条（统计与上下文读数，
  高 26px）；座位从 70px 过渡到 130px 的中间帧里状态条保持在 y=814..840 不动，预览淡出。
- 收起时点击上下文读数按钮打开弹层且不展开输入框，按 `Escape` 只关闭弹层；
  从预览按钮反向 Tab 可聚焦状态条里的上下文读数按钮，正向 Tab 不会进入隐藏的输入卡片。
  点击状态条空白处会收起输入框。
- 点击预览展开后焦点进入编辑器，蒙版出现且卡片可见；展开时点击上下文读数再按 `Escape` 只关闭弹层并保持展开，
  点击状态条空白处仍会收起输入框。
  点击会话消息区域会收起输入框；在预览按钮上按 `Enter` 可展开并聚焦编辑器；桌面悬停预览显示“展开输入框”提示。
  收起前输入的草稿在再次展开后保留；按 `Escape` 收起后焦点回到预览按钮。
- 收起状态下向 `conversation.input.dock` 注入上方的停靠块会立即带上折叠标记并被隐藏（高度 0、`max-height: 0`），
  展开后恢复显示；移除该块后只保留输入卡片的折叠标记。
- 页面没有 console 错误或未捕获异常。

本轮键盘跟随修复在一次性 Web profile 中复制本地会话后验证：

- 390×844 浅色与深色下展开输入框，模拟 `visualViewport` 高度从 844px 收缩到 500px（`offsetTop` 为 0）时，
  滚动区获得 `data-dsh-mcc-keyboard`，`clientHeight` 从 768px 缩到 424px，
  `scrollTop` 从 1200px 增到 1544px；输入卡片底部、状态条底部和座位底部都在 y=500，
  消息区底部与输入卡片顶部同在 y=370，最后一条消息不再被输入框遮住；蒙版仍覆盖 y=0..844。
  键盘关闭后高度、滚动位置和属性恢复。
- 展开后向上滚动 40px 再模拟键盘打开和关闭，距底距离保持 40px，关闭后原滚动位置恢复；
  键盘打开时点击消息区域会收起输入框，并移除 `data-dsh-mcc-keyboard`、`--dsh-mcc-keyboard-inset` 与 `max-height`。
- 把 `visualViewport.offsetTop` 设为 344px 模拟浏览器自行平移时，滚动区 inset 降回 0，座位回到 y=844，
  消息区仍停在输入卡片顶部，不重复抬升；键盘关闭后恢复。
- 通过 CDP 把布局视口高度从 844px 缩到 500px 模拟布局视口直接缩小（Android 路径）时，滚动区随布局缩短，
  `scrollTop` 从 1200px 增到 1544px 并保持贴底，消息区底部与卡片顶部对齐；恢复高度后回到原位置。

以下项目在上一轮实现中验证，本次改动未触及相关路径：

- 展开时可用滚轮和触摸滚动长对话；点击消息操作按钮等背景控件会收起输入框且不执行该控件，
  注入 `conversation.input.dock` 的按钮在展开时可正常点击且不会收起。
- 长对话滚动到底时最后一条消息底部位于收起预览上方；附件与编辑器保持挂载（未单独实机验证附件）；
  停用插件后不残留蒙版、预览、样式或 DOM 标记。

真实 iOS 软键盘的出现与平移动画仍需在手机上复核；本次在无头 Chrome 中模拟了 `visualViewport` 几何变化、
浏览器平移和布局视口缩小，未在 WebKit 实机验证。
升级 DSH 后需复核：输入框状态标记、输入卡片与上方输入区停靠块的挂载时机、状态条可见性、
原生输入卡片的 token 与 placeholder 结构、预览对齐、蒙版层叠、键盘抬升和停用清理。
