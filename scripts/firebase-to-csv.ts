import * as admin from 'firebase-admin';
import * as fs from 'fs';
import * as path from 'path';

// Firebase Admin SDK の初期化
const serviceAccountPath = path.join(
  process.cwd(),
  'gedokun-dataset-maker-firebase-adminsdk-fbsvc-05bc1fcec1.json'
);

const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: `https://${serviceAccount.project_id}-default-rtdb.firebaseio.com`,
});

const db = admin.database();

async function downloadAndSaveJson() {
  console.log('Firebase Realtime Databaseからデータを取得中...');
  
  try {
    // ルートからすべてのデータを取得
    const snapshot = await db.ref('/').once('value');
    const data = snapshot.val();
    
    if (!data) {
      console.log('データが見つかりませんでした。');
      process.exit(1);
    }
    
    // JSONファイルとして保存
    const outputPath = path.join(process.cwd(), 'document', `firebase_export_${Date.now()}.json`);
    fs.writeFileSync(outputPath, JSON.stringify(data, null, 2), 'utf8');
    console.log(`JSONファイルを作成しました: ${outputPath}`);
    
    // データ構造を確認
    console.log('\n--- データ構造 ---');
    console.log('トップレベルのキー:', Object.keys(data));
    
    // 各キーの詳細を表示
    for (const key of Object.keys(data)) {
      const value = data[key];
      if (typeof value === 'object' && value !== null) {
        const subKeys = Object.keys(value);
        console.log(`\n"${key}": ${subKeys.length} 件のエントリ`);
        
        // 最初のエントリの構造を表示
        if (subKeys.length > 0) {
          const firstKey = subKeys[0];
          const firstEntry = value[firstKey];
          console.log(`  最初のエントリ (キー: ${firstKey}):`);
          console.log(`  フィールド: ${Object.keys(firstEntry).join(', ')}`);
          console.log(`  サンプル:`, JSON.stringify(firstEntry, null, 4).substring(0, 500));
        }
      } else {
        console.log(`\n"${key}":`, value);
      }
    }
    
    return data;
    
  } catch (error) {
    console.error('エラーが発生しました:', error);
    process.exit(1);
  }
}

async function main() {
  try {
    await downloadAndSaveJson();
  } finally {
    await admin.app().delete();
  }
}

main();
