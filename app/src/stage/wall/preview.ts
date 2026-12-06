// 开发用：查看名字墙各场景，不进构建产物
import { createWall } from './createWall';

const surnames = '王李张刘陈杨赵黄周吴徐孙胡朱高林何郭马罗梁宋郑谢韩唐';
const given = ['伟', '芳', '娜', '敏', '静', '子轩', '浩然', '梓涵', '一鸣', '思远', '佳琪'];
const people = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ name: i === 3 ? '张伟（财务部）' : i === 5 ? 'Alexander Wolfe' : `${surnames[i % 26]}${given[(i * 7) % 11]}${i >= 286 ? i : i >= 143 ? '儿' : ''}` }));

const wall = createWall(document.getElementById('stage') as HTMLCanvasElement);
const status = document.getElementById('status')!;
wall.showReady(people(90));

document.querySelectorAll('button').forEach((button) =>
  button.addEventListener('click', () => {
    button.blur();
    status.textContent = '';
    if (button.hasAttribute('data-spin')) return wall.spin(30);
    const pool = people(Number(button.dataset.n));
    const winners = pool.filter((_, i) => i % 3 === 0).slice(0, Number(button.dataset.k));
    wall.showReady(pool);
    wall.reveal({ pool, winners, instant: false, onDone: () => (status.textContent = '完成') });
  }),
);
