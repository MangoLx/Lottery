// 开发用：在浏览器里查看各种揭晓场景，不进构建产物
import { createStage } from './createStage';

const surnames = '王李张刘陈杨赵黄周吴徐孙胡朱高林何郭马罗梁宋郑谢韩唐';
const given = ['伟', '芳', '娜', '敏', '静', '子轩', '浩然', '梓涵', '一鸣', '思远', '佳琪'];
const pool = Array.from({ length: 94 }, (_, i) => ({
  name: i === 7 ? '张伟（财务部）' : i === 9 ? 'Alexander Wolfe' : surnames[i % 26] + given[(i * 7 + Math.floor(i / 25)) % 11] + (i > 76 ? '儿' : ''),
})).filter((p, i, all) => all.findIndex((q) => q.name === p.name) === i);

const stage = createStage(document.getElementById('stage') as HTMLCanvasElement);
const status = document.getElementById('status')!;
stage.showReady(pool);

const cases: Record<string, { indexes: number[]; long?: boolean; instant?: boolean }> = {
  five: { indexes: [3, 21, 40, 55, 70] },
  two: { indexes: [11, 62] },
  solo: { indexes: [33] },
  long: { indexes: [48], long: true },
  longname: { indexes: [7, 9, 15, 28, 44] },
  instant: { indexes: [2, 18, 36], instant: true },
};

document.querySelectorAll('button').forEach((button) =>
  button.addEventListener('click', () => {
    const name = button.dataset.case!;
    button.blur();
    status.textContent = '';
    if (name === 'spin') return stage.spin();
    const config = cases[name];
    stage.reveal({
      pool, winners: config.indexes.map((i) => pool[i]), prizeName: '三等奖', long: !!config.long, instant: !!config.instant,
      onDone: () => (status.textContent = '完成'),
    });
  }),
);
