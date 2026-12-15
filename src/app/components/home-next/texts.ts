// Words of the new home page. They move to the admin and the locale files when
// the page replaces the current home.
import { useTranslation } from 'react-i18next';

const en = {
  hero: {
    lines: ['We put brands', 'in motion.'],
    sub: 'Motion design, interface animation, websites and After Effects tools. Ten years of experience, working remotely with teams everywhere.',
    start: 'Start a project', work: 'See the work', reel: 'Watch with sound', reelTitle: 'Showreel',
  },
  cursor: { play: 'Play', drag: 'Drag', open: 'Open' },
  work: { title: 'Selected work', see: 'See the project', more: 'More projects', all: 'See all {{n}} projects', watch: 'Play {{title}}' },
  icons: {
    title: 'Small animations that explain.',
    text: 'Animated Lottie icons and a logo, made for Grapevine and Proxley.',
    hintMouse: 'Move over them.', hintTouch: 'Tap one to play it.', icon: 'Play animation {{n}}',
  },
  system: {
    title: 'Timing is a design decision.',
    text: 'In a design system, motion has rules: how long, how fast, and what happens for people who prefer less movement. Change them here and take the CSS with you.',
    duration: 'Duration', curve: 'Curve', spacing: 'Spacing', reduced: 'Reduced motion', play: 'Play again', copy: 'Copy CSS', copied: 'Copied',
    presets: { standard: 'Standard', enter: 'Enter', exit: 'Exit', overshoot: 'Overshoot', linear: 'Linear' },
    handle: 'Curve point {{n}}. Use the arrow keys to move it.',
    ui: { toast: 'Your film is ready', toastSub: 'Version 3, with subtitles', toggle: 'Subtitles', button: 'Export', done: 'Done', rows: ['Storyboard', 'Animation', 'Sound'] },
  },
  web: {
    title: 'Websites, from design to code.',
    text: 'Built with the same care for movement as our films.',
    sites: { smiletrip: 'Travel agency website', laarifshop: 'Online shop for photo and video gear' },
    visit: 'Visit {{name}} (opens in a new tab)',
  },
  tools: {
    title: 'When a task repeats, we build the tool.',
    text: 'Both are made for motion designers, and we use them too.',
    automator: 'One After Effects template and a spreadsheet become as many versions as you need.',
    packager: 'Turns an Adobe extension folder into a signed file, ready to install.',
    see: 'See the tool',
    cols: ['Name', 'Colour'], steps: ['Check the manifest', 'Protect the code', 'Sign', 'Build the .zxp'],
  },
  years: {
    title: 'Ten years on the timeline', now: 'now', drag: 'Year on the timeline', brands: 'Names you will find in our projects',
    roles: { cop: 'Film for COP22, with ADHOC', vadela: 'Motion design for the agency and its clients', technocratie: 'Films for Nestlé, Total, BIC, LG', greensmile: 'Films for its berry, tomato and avocado events', fastoosh: 'Our own studio', afd: 'Films and visuals', bluelions: 'Films for JTI and NOVACIM', careem: 'Campaign videos in Morocco' },
  },
  process: { title: 'How it goes', times: 'How long it takes' },
  end: { lines: ['Let’s make', 'yours move.'] },
};
type Texts = typeof en;

const fr: Texts = {
  hero: {
    lines: ['Vos marques,', 'en mouvement.'],
    sub: 'Motion design, animation d’interfaces, sites web et outils After Effects. Dix ans d’expérience, à distance avec des équipes partout dans le monde.',
    start: 'Démarrer un projet', work: 'Voir les projets', reel: 'Regarder avec le son', reelTitle: 'Showreel',
  },
  cursor: { play: 'Lire', drag: 'Glisser', open: 'Ouvrir' },
  work: { title: 'Projets choisis', see: 'Voir le projet', more: 'Autres projets', all: 'Voir les {{n}} projets', watch: 'Lire {{title}}' },
  icons: {
    title: 'De petites animations qui expliquent.',
    text: 'Des icônes Lottie animées et un logo, créés pour Grapevine et Proxley.',
    hintMouse: 'Passez la souris dessus.', hintTouch: 'Touchez-en une pour la lancer.', icon: 'Lire l’animation {{n}}',
  },
  system: {
    title: 'Le rythme est un choix de design.',
    text: 'Dans un design system, le mouvement a des règles : sa durée, sa vitesse, et ce qui se passe pour les personnes qui préfèrent moins d’animations. Modifiez-les ici et repartez avec le CSS.',
    duration: 'Durée', curve: 'Courbe', spacing: 'Espacement', reduced: 'Animations réduites', play: 'Rejouer', copy: 'Copier le CSS', copied: 'Copié',
    presets: { standard: 'Standard', enter: 'Entrée', exit: 'Sortie', overshoot: 'Rebond', linear: 'Linéaire' },
    handle: 'Point {{n}} de la courbe. Utilisez les flèches du clavier pour le déplacer.',
    ui: { toast: 'Votre film est prêt', toastSub: 'Version 3, avec sous-titres', toggle: 'Sous-titres', button: 'Exporter', done: 'Terminé', rows: ['Storyboard', 'Animation', 'Son'] },
  },
  web: {
    title: 'Des sites web, du design au code.',
    text: 'Avec le même soin du mouvement que dans nos films.',
    sites: { smiletrip: 'Site d’une agence de voyages', laarifshop: 'Boutique en ligne de matériel photo et vidéo' },
    visit: 'Visiter {{name}} (nouvel onglet)',
  },
  tools: {
    title: 'Quand une tâche se répète, on crée l’outil.',
    text: 'Les deux sont faits pour les motion designers, et on les utilise aussi.',
    automator: 'Un modèle After Effects et un tableau deviennent autant de versions que nécessaire.',
    packager: 'Transforme le dossier d’une extension Adobe en fichier signé, prêt à installer.',
    see: 'Voir l’outil',
    cols: ['Nom', 'Couleur'], steps: ['Vérifier le manifest', 'Protéger le code', 'Signer', 'Créer le .zxp'],
  },
  years: {
    title: 'Dix ans sur la timeline', now: 'aujourd’hui', drag: 'Année sur la timeline', brands: 'Des noms à retrouver dans nos projets',
    roles: { cop: 'Film pour la COP22, avec ADHOC', vadela: 'Motion design pour l’agence et ses clients', technocratie: 'Films pour Nestlé, Total, BIC, LG', greensmile: 'Films pour ses événements fruits rouges, tomate et avocat', fastoosh: 'Notre propre studio', afd: 'Films et visuels', bluelions: 'Films pour JTI et NOVACIM', careem: 'Vidéos de campagne au Maroc' },
  },
  process: { title: 'Comment ça se passe', times: 'Combien de temps' },
  end: { lines: ['À votre tour', 'de bouger.'] },
};

const ar: Texts = {
  hero: {
    lines: ['نصنع الحركة', 'لعلامتك التجارية.'],
    sub: 'موشن ديزاين، تحريك واجهات، مواقع ويب وأدوات After Effects. عشر سنوات من الخبرة، ونعمل عن بُعد مع فرق في كل مكان.',
    start: 'ابدأ مشروعًا', work: 'شاهد الأعمال', reel: 'شاهد مع الصوت', reelTitle: 'شوريل',
  },
  cursor: { play: 'تشغيل', drag: 'اسحب', open: 'فتح' },
  work: { title: 'أعمال مختارة', see: 'شاهد المشروع', more: 'مشاريع أخرى', all: 'شاهد كل المشاريع ({{n}})', watch: 'تشغيل {{title}}' },
  icons: {
    title: 'رسوم متحركة صغيرة تشرح الفكرة.',
    text: 'أيقونات Lottie متحركة وشعار، صُممت لـ Grapevine وProxley.',
    hintMouse: 'مرّر الفأرة فوقها.', hintTouch: 'المس واحدة لتشغيلها.', icon: 'تشغيل الرسم المتحرك {{n}}',
  },
  system: {
    title: 'التوقيت قرار تصميمي.',
    text: 'في نظام التصميم، للحركة قواعد: مدتها، سرعتها، وما يحدث لمن يفضلون حركة أقل. غيّرها هنا وخذ كود CSS معك.',
    duration: 'المدة', curve: 'المنحنى', spacing: 'التباعد', reduced: 'حركة أقل', play: 'أعد التشغيل', copy: 'انسخ CSS', copied: 'تم النسخ',
    presets: { standard: 'قياسي', enter: 'دخول', exit: 'خروج', overshoot: 'ارتداد', linear: 'خطي' },
    handle: 'النقطة {{n}} من المنحنى. استخدم أسهم لوحة المفاتيح لتحريكها.',
    ui: { toast: 'فيلمك جاهز', toastSub: 'النسخة 3، مع الترجمة', toggle: 'الترجمة', button: 'تصدير', done: 'تم', rows: ['القصة المصورة', 'التحريك', 'الصوت'] },
  },
  web: {
    title: 'مواقع ويب، من التصميم إلى الكود.',
    text: 'بنفس العناية بالحركة التي نضعها في أفلامنا.',
    sites: { smiletrip: 'موقع وكالة أسفار', laarifshop: 'متجر إلكتروني لمعدات التصوير والفيديو' },
    visit: 'زيارة {{name}} (في نافذة جديدة)',
  },
  tools: {
    title: 'عندما تتكرر المهمة، نبني الأداة.',
    text: 'الأداتان مصممتان لمصممي الموشن، ونستخدمهما نحن أيضًا.',
    automator: 'قالب After Effects واحد وجدول بيانات يتحولان إلى أي عدد من النسخ تحتاجه.',
    packager: 'يحوّل مجلد إضافة Adobe إلى ملف موقّع وجاهز للتثبيت.',
    see: 'شاهد الأداة',
    cols: ['الاسم', 'اللون'], steps: ['فحص ملف manifest', 'حماية الكود', 'التوقيع', 'إنشاء ملف zxp.'],
  },
  years: {
    title: 'عشر سنوات على الخط الزمني', now: 'الآن', drag: 'السنة على الخط الزمني', brands: 'أسماء ستجدها في مشاريعنا',
    roles: { cop: 'فيلم لمؤتمر COP22 مع ADHOC', vadela: 'موشن ديزاين للوكالة وعملائها', technocratie: 'أفلام لـ Nestlé وTotal وBIC وLG', greensmile: 'أفلام لمؤتمراتها حول التوت والطماطم والأفوكادو', fastoosh: 'استوديونا الخاص', afd: 'أفلام ومواد بصرية', bluelions: 'أفلام لـ JTI وNOVACIM', careem: 'فيديوهات حملات في المغرب' },
  },
  process: { title: 'كيف نعمل', times: 'كم يستغرق ذلك' },
  end: { lines: ['حان وقت', 'أن تتحرك علامتك.'] },
};

const all: Record<string, Texts> = { en, fr, ar };

export function useTexts(): Texts {
  const { i18n } = useTranslation();
  return all[i18n.language] ?? en;
}
export const fill = (s: string, values: Record<string, string | number>) =>
  s.replace(/\{\{(\w+)\}\}/g, (_, k) => String(values[k] ?? ''));
