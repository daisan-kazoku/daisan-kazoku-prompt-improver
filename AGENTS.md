このリポジトリでの開発ルール

- 実装タスクの進捗メモや設計メモは、`document/@document_*.md` というファイル名で管理してください。
  - 例: `document/@document_progress.md`, `document/@document_gedokun-ui.md` など
  - 複数人で作業する場合も、この `@document` 系ファイルにタスクの意図と進捗を書いておくこと
- コードの変更は、既存のスタイル（TypeScript + React + Tailwind）に合わせて最小限に行ってください。
- Supabase など外部サービスとの連携が必要な場合でも、まずはダミーデータやモックで UI を確認できるようにしてから、本番の連携を実装してください。
- 新しいルールや運用方法を追加したい場合は、この `AGENTS.md` を更新し、`@document` 系ファイルにもメモを残してください。

