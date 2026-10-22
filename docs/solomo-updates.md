# Solomo 自建版本更新

本版本：<https://github.com/Solomosolution/mailcheap>。
原作者：<https://github.com/marclou/mailcheap>。

- `origin` 指向 Solomosolution fork，伺服器從這裡取得已測試版本。
- `upstream` 指向原作者，只供開發環境取得上游更新。
- 自訂功能保存在我們的 `main`；網站的原始碼連結亦指向我們的公開版本。

## 開發環境合併上游

先確認沒有未提交工作，再執行：

```sh
git switch main
git pull --ff-only origin main
git fetch upstream
git merge upstream/main
```

如有衝突，處理並檢查自訂接口及 `lib/site.js` 的原始碼連結仍保留。
通過 repo 要求的測試、lint、build 及安全審查後，再 `git push origin main`。
上游版本可能包含部署設定或環境變數變動，更新時一併閱讀。

## 伺服器首次轉用 fork

先確認目前 repo、分支、未提交修改及部署腳本。不要覆蓋 `.env` 或其他本機設定。
在既有 MailCheap repo 將遠端改為：

```sh
git remote set-url origin https://github.com/Solomosolution/mailcheap.git
git fetch origin
```

確認伺服器的 `main` 可 fast-forward 後，才執行 `git pull --ff-only origin main`，再沿用原本的 build、重啟及驗收流程。若無法 fast-forward，先檢查本機 commit，不要 reset 或 force。

日後伺服器繼續從 `origin/main` 更新；原作者更新先在開發環境合併及驗證，不直接在正式環境處理衝突。
