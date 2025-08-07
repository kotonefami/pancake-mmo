<div align="center">
<img src="./packages/game/assets/main/textures/misc/icon-alpha.png" width="100" />
<h1>Pancake-MMO <small>v2022.05.30</small></h1>
<table>
  <tr>
    <td>Presented by</td>
    <td><a href="https://kotonone.org" target="_blank"><img src="https://kotonone.org/kotonone.svg" width="120" /></a></td>
  </tr>
</table>
</div>

![Pancake Title Screen](./packages/game/assets/main/textures/misc/title-screen.png)

## 概要

Pancake は、2021年9月～2022年5月に開発されていた MMORPG です。ドキュメント上では Pancake-MMO と呼ばれることもあります。
Hub Server, Game Server, Client の3つのコンポーネントで構成されています。

琴音ふぁみによる経緯や私情については ESSAY.md をご覧ください。

開発記録やプロトコル仕様については docs フォルダをご覧ください。

### コンポーネント概要

- **Hub Server**
    - Node.js + HTTPS/SSLによるセキュア通信
    - MySQL によるアカウント・サーバー情報管理
    - ゲームサーバー情報の提供・サーバーリストAPI
    - クライアントアップデート配信（update-info.json, files/）
    - bcrypt によるパスワードハッシュ化
    - トークン生成・DNS解決

- **Game Server (Ichigo)**
    - Node.js によるサーバー実装
    - ゲームコアロジック・オブジェクト・エンティティ・モブ管理
    - MySQL によるゲームデータ永続化
    - TPS（Tick Per Second）・処理範囲・破棄時間の動的設定
    - Hub Server との連携・認証
    - クライアントとのリアルタイム通信（WebSocket）

- **Client**
    - Electron によるクロスプラットフォームデスクトップアプリ
    - Three.js による3Dグラフィックス表示
    - アセット管理・キャッシュ（フォント, マップ, テクスチャ, サウンド, MMDモデル）
    - 独自マップフォーマット: `.pancakemap`
    - 設定ファイルによるユーザー設定・テーマ・音量管理
    - DevTools・デバッグモード・エクスプロイトモード対応
    - ローカルAPI（pancake.core, pancake.debug）による拡張性
    - 自動アップデート（起動時に Hub Server から取得・整合性チェック・適用）
    - ユーザー認証・サーバー選択
    - デバッグ機能
    - マップエディター
    - Windows/Mac 両対応

### 技術スタック
- **バックエンド (Hub Server, Game Server):**
    - Node.js
    - MySQL
    - WebSocket
- **クライアント:**
    - Electron
    - Node.js
    - HTML
    - CSS
    - JavaScript
    - Three.js

### ライセンスおよびクレジット
権利は Kotonone に帰属します。
一部の開発者については、本人の了承を得たうえで名前をマスクしてアップロードしている場合があります。

ソースコードは Apache License 2.0 で提供されています。
ただし、`packages/game/assets` 配下のアセットについては、各権利者にすべての権利が帰属します。

## 実行方法
### Hub Server
```sh
cd packages/hub
node hub.js
```

### Game Server
```sh
cd packages/ichigo
node ichigo.js
```

### Client
```sh
cd packages/game
npm install
npx electron@24.3.0 .
```

#### 引数
- --about
- --updater
- --map-editor

#### DevTools
DevTools を開くには、一度起動した後に、`%APPDATA%\Pancake\Data\Setting` もしくは `Application Support\Pancake\Data\Setting` の JSON ファイルを、以下のように編集してください。

```json
{
    "debug": {
        "canOpenDevTools": true,
        "isEnabled": true
    }
}
```
