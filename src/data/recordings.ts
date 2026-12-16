/** Public uploads linked by the author's GitHub profile. Keep original titles. */
export const channel = 'https://space.bilibili.com/668446999';
export const recordings = [
  { id: 'BV1jApF6DEmQ', title: '摸了两天的肖协一开头', en: 'Two days with the opening of Chopin’s first concerto', duration: '03:52', kind: 'piano' },
  { id: 'BV1QePhzNE9E', title: '肖邦第三叙事曲', en: 'Chopin’s third ballade', duration: '06:58', kind: 'piano' },
  { id: 'BV1YaN26vEoG', title: '叙四引子，随手抓抓', en: 'Sketching the opening of Ballade No. 4', duration: '00:36', kind: 'piano' },
  { id: 'BV1aHNB6gEMG', title: '革命练习曲 熟悉谱子中', en: 'Getting to know the Revolutionary Étude', duration: '03:18', kind: 'piano' },
  { id: 'BV1qQdtB2Edx', title: '试玩悲怆三', en: 'Trying out the Pathétique finale', duration: '02:41', kind: 'piano' },
  { id: 'BV1Tohs6FEHF', title: '来试试AI能否读懂狗狗的心', en: 'Can AI tell what a dog is feeling?', duration: '00:24', kind: 'research' },
] as const;

export const watch = (id: string) => 'https://www.bilibili.com/video/' + id + '/';
export const dogFilm = recordings.find(film => film.kind === 'research')!;
