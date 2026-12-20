# prometheus-chan

サーバー・ネットワーク機器などを擬人化して監視するソフトウェア

## Setup

Requirements

- Bun
- Nix

```
nix develop
bun run build
bun run runner <pack>
```

起動後、`alert.yaml`で指定したポート(既定では3000)にブラウザからアクセスします。
Alertmanagerのwebhookの送り先は`http://<host>:<port>/alert`です。

## 開発

| タスク             | 内容                                       |
| ------------------ | ------------------------------------------ |
| `bun run build`    | フロントエンドを`dist/`にバンドル          |
| `bun run runner`   | サーバーを起動                             |
| `bun run check`    | 型チェックとBiomeによる整形                |
| `bun run loadtest` | 負荷テスト用のダミーexporterを9100番で起動 |

負荷テスト用exporterは、9100番にブラウザからアクセスするとスライダーで各メトリクスの値を調整できます。
PrometheusとAlertmanagerは`podman-compose up`で起動し、runnerを`bun run runner default`で起動すると、スライダーの変化がすぐキャラクターに反映されます。

## パック

`packs/<pack>/`に次のファイルを置きます。

- anim.yaml ... クエリと立ち絵の動き。クエリの値は`move`の式から変数として参照できる
- alert.yaml ... サーバーのポートと、alertnameごとの音声
- AGENTS.md ... キャラクター設定
- images/, voices/ ... 立ち絵と音声

サンプルとして、負荷テスト用exporter向けの`packs/default`があります。

# License

本ソフトウェアは、MIT Licenseの元で公開されます。ただし、packs配下のアセットには適用されません。
