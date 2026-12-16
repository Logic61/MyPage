# MyPage 匿名留言系统

Astro 站点部署到 GitHub Pages（`https://logic61.github.io/MyPage/`），留言后端由 Cloudflare Worker (`mypage-comments`) + D1 (`mypage-comments`) 承载：

- 无需登录，选填昵称即可留言；
- 支持盖楼回复（按楼层展开与增量加载）；
- 提交前由 AI 审核（依次尝试 `glm-4.7-flash`、`glm-4-flash-250414`、`glm-4.6v-flash`，不可用时回退至 `agnes-3.0-flash`），放行后才写入 D1；
- 提供 `/admin` 站长管控台（支持全局暂停/恢复新留言、单条隐藏/恢复显示）。

## 本地开发

```sh
wrangler d1 migrations apply DB --local --config workers/comments/wrangler.toml
wrangler dev --config workers/comments/wrangler.toml --var SITE_ORIGIN:http://localhost:4321 --port 8787
```

另开终端运行 `npm run dev -- --port 4321`。前端在 `DEV` 模式下默认请求 `http://127.0.0.1:8787/comments`（可通过 `PUBLIC_COMMENTS_API` 覆盖）。
