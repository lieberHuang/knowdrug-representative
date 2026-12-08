/* The three Chinese preview surfaces share one library of completed videos. */
const VideoDesk = (() => {
  const { primaryRep, secondaryRep, read, write, update, uid } = SaishengDemo;
  const root = new URL('../', document.currentScript.src);
  const asset = name => new URL('knowdrug-representative/assets/' + name, root).href;
  const cover = asset('representative.jpg');
  const sampleRepresentatives = {
    [primaryRep]: { name: '林晓', photo: cover, phone: '13900000118' },
    [secondaryRep]: { name: '谢安琪', photo: cover, phone: '13900000113' }
  };
  const requiredClips = {
    welcome: { title: '数字人欢迎视频', type: 'narration', file: 'welcome-intro-20261116.mp4', duration: 30, poster: 'welcome-intro-20261116.jpg' },
    perioperative: { title: '肺癌围术期情景互动', type: 'interaction', file: 'perioperative-v2.mp4', duration: 30, poster: 'perioperative-v2.jpg' },
    oncology: { title: '肿瘤治疗资料介绍', type: 'narration', file: 'template-oncology-fast.mp4', duration: 30, poster: 'template-oncology.jpg' },
    pd1: { title: 'PD-1 相关学术问答', type: 'narration', file: 'template-pd1-fast.mp4', duration: 30, poster: 'template-pd1.jpg' }
  };
  const captions = [];
  const gallery = Object.entries(requiredClips).map(([id, clip]) => ({
    id, title: clip.title, type: clip.type, duration: clip.duration, src: asset(clip.file), poster: asset(clip.poster), captions
  }));
  const initialDate = read('initial-video-date', '');
  const completedAt = initialDate || new Date(Date.now() - 86400000).toISOString();
  if (!initialDate) write('initial-video-date', completedAt);

  function representatives() {
    return Object.fromEntries(Object.entries({ ...sampleRepresentatives, ...read('representatives', {}) })
      .map(([id, rep]) => [id, { id, photo: cover, ...sampleRepresentatives[id], ...rep }]));
  }

  function clip(clipId) {
    return gallery.find(item => item.id === clipId);
  }

  function completedVideo({ id, repId, title, description, source, at }) {
    return { id, repId, title, description, type: source.type, at, clip: { ...source, id, title } };
  }

  const initialVideos = [
    completedVideo({ id: 'ready-' + primaryRep, repId: primaryRep, title: '数字人欢迎视频', description: '代表介绍与联系入口。', source: clip('welcome'), at: completedAt }),
    completedVideo({ id: 'ready-' + secondaryRep, repId: secondaryRep, title: '肺癌围术期情景互动', description: '围术期相关学术资料解读。', source: clip('perioperative'), at: completedAt })
  ];

  function videos(repId) {
    return [...read('published-videos', []), ...initialVideos]
      .filter(item => !repId || item.repId === repId)
      .sort((a, b) => b.at.localeCompare(a.at));
  }

  function publish({ repId, title, description, clipId }) {
    const source = clip(clipId);
    const name = title.trim();
    if (!representatives()[repId] || !source || !name || name.length > 80) {
      throw new Error('请选择代表和成片，并填写 80 字以内的标题。');
    }
    if (read('employment', {})[repId] === '离职') {
      throw new Error('所选代表已离职，请重新选择下发对象。');
    }
    const finished = completedVideo({ id: 'ready-' + uid(), repId, title: name, description: description.trim(), source, at: new Date().toISOString() });
    update('published-videos', [], existing => [finished, ...existing]);
    return finished;
  }

  return { gallery, representatives, videos, publish };
})();
