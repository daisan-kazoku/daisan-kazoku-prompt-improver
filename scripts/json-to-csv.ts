import * as fs from 'fs';
import * as path from 'path';

type Judgment = {
  category?: string;
  hasIssue: boolean;
  judgedAt: string;
};

type Post = {
  content: string;
  createdAt: string;
  nickname: string;
  judgment: Judgment;
};

type PostsData = {
  posts: Record<string, Post>;
};

// CSVエスケープ関数
function escapeCsvField(value: string | number | boolean | undefined | null): string {
  const str = String(value ?? '');
  // ダブルクォート、カンマ、改行を含む場合はダブルクォートで囲む
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return `"${str}"`;
}

function main() {
  // JSONファイルを読み込み
  const jsonPath = path.join(process.cwd(), 'document', 'firebase_export_1769415002113.json');
  const data: PostsData = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

  const posts = data.posts;
  const postIds = Object.keys(posts).sort((a, b) => Number(a) - Number(b));

  console.log(`総投稿数: ${postIds.length}`);

  // CSVヘッダー
  const header = '"id","nickname","content","createdAt","hasIssue","category","judgedAt"';

  // CSV行を作成
  const rows = postIds.map((id) => {
    const post = posts[id];
    return [
      escapeCsvField(id),
      escapeCsvField(post.nickname),
      escapeCsvField(post.content),
      escapeCsvField(post.createdAt),
      escapeCsvField(post.judgment.hasIssue),
      escapeCsvField(post.judgment.category || ''),
      escapeCsvField(post.judgment.judgedAt),
    ].join(',');
  });

  // CSVファイルに書き込み
  const csvContent = [header, ...rows].join('\n');
  const outputPath = path.join(process.cwd(), 'document', `gedokun_posts_with_judgment.csv`);

  fs.writeFileSync(outputPath, csvContent, 'utf8');
  console.log(`CSVファイルを作成しました: ${outputPath}`);

  // 統計を表示
  const stats = {
    total: postIds.length,
    hasIssueTrue: 0,
    hasIssueFalse: 0,
    categories: {} as Record<string, number>,
  };

  postIds.forEach((id) => {
    const post = posts[id];
    if (post.judgment.hasIssue) {
      stats.hasIssueTrue++;
      const category = post.judgment.category || 'unknown';
      stats.categories[category] = (stats.categories[category] || 0) + 1;
    } else {
      stats.hasIssueFalse++;
    }
  });

  console.log('\n--- 統計 ---');
  console.log(`hasIssue=true: ${stats.hasIssueTrue} 件`);
  console.log(`hasIssue=false: ${stats.hasIssueFalse} 件`);
  console.log('\nカテゴリ別:');
  Object.entries(stats.categories)
    .sort((a, b) => b[1] - a[1])
    .forEach(([category, count]) => {
      console.log(`  ${category}: ${count} 件`);
    });

  // 最初の5件をプレビュー
  console.log('\n--- データプレビュー (最初の5件) ---');
  postIds.slice(0, 5).forEach((id, index) => {
    const post = posts[id];
    console.log(`\n[${index + 1}] ID: ${id}`);
    console.log(`  ニックネーム: ${post.nickname}`);
    console.log(`  内容: ${post.content.substring(0, 50)}...`);
    console.log(`  作成日: ${post.createdAt}`);
    console.log(`  hasIssue: ${post.judgment.hasIssue}`);
    console.log(`  category: ${post.judgment.category || '(なし)'}`);
  });
}

main();
