const sections = [
  { name: '北坡', start: 116, finish: 238, load: () => import('./desk-segments/north.js') },
  { name: '山脊', start: 238, finish: 351, load: () => import('./desk-segments/ridge.js') },
  { name: '东谷', start: 351, finish: 127, load: () => import('./desk-segments/valley.js') },
];

function textElement(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

function action(text, run) {
  const button = textElement('button', text);
  button.type = 'button';
  button.addEventListener('click', run);
  return button;
}

function picture(url, name) {
  const image = new Image();
  image.src = url;
  image.alt = `${name}高程详图`;
  return image;
}

export function renderProfile(container, recordView) {
  const list = document.createElement('ol');
  const detail = document.createElement('div');
  detail.className = 'profile-detail';
  detail.setAttribute('aria-live', 'polite');

  for (const section of sections) {
    const row = textElement('li', `${section.name}：${section.start} 至 ${section.finish} 米 `);
    row.append(action(`查看${section.name}`, async () => {
      detail.replaceChildren(textElement('p', `正在读取${section.name}`));
      try {
        const { description, chart } = await section.load();
        const heading = textElement('h3', section.name);
        const summary = textElement('p', description);
        const graphic = document.createElement('div');
        const showChart = action('打开高程详图', () => {
          const image = picture(chart, section.name);
          image.addEventListener('load', () => recordView({ section: section.name, view: '高程详图' }));
          image.addEventListener('error', () => {
            graphic.replaceChildren(textElement('p', '高程详图暂时无法读取'));
          });
          graphic.replaceChildren(image);
        });
        const closeChart = action('收起高程详图', () => graphic.replaceChildren());
        detail.replaceChildren(heading, summary, showChart, closeChart, graphic);
        recordView({ section: section.name, view: '路段概要' });
      } catch {
        detail.replaceChildren(textElement('p', `${section.name}暂时无法读取`));
      }
    }));
    list.append(row);
  }
  container.replaceChildren(list, detail);
}
