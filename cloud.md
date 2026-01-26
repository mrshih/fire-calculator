# 改版更新說明

## 程式版本

每次改版時，必須更新設定頁面的「程式版本」。

### 更新位置

檔案：`index.html`

找到以下程式碼（位於設定頁面區塊內）：

```html
<div class="settings-footer">
    <p class="settings-version">程式版本：2026-01-26 22:02</p>
</div>
```

### 更新方式

將日期時間改為當前的日期與時間，格式為：`YYYY-MM-DD HH:MM`

例如：
```html
<p class="settings-version">程式版本：2026-02-15 14:30</p>
```

### 注意事項

- 時間格式採用 24 小時制
- 請確保每次有功能變更或修正時都要更新此值
