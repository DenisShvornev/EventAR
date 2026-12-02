const strings = {
  language: ["Язык", "Language"],
  projects: ["Проекты", "Projects"],
  homeHelp: [
    "Подготовьте площадку дома и возьмите расстановку с собой на телефон.",
    "Plan your venue at home and take the layout to the site on your phone.",
  ],
  plan: ["План площадки", "Venue plan"],
  scene: ["Пустая сцена", "Empty scene"],
  new2D: ["Начать с 2D-плана", "Start from a 2D plan"],
  new3D: ["Начать в 3D", "Start in 3D"],
  fromPlanHelp: [
    "Откройте PNG, JPEG, WebP или PDF. Отметьте известное расстояние и расставьте объекты.",
    "Open a PNG, JPEG, WebP or PDF. Mark a known distance and place objects.",
  ],
  fromSceneHelp: [
    "Начните с сетки в метрах. Добавьте свою модель GLB или один из примеров.",
    "Start with a metre grid. Add your own GLB model or a built-in example.",
  ],
  onDevice: ["На этом устройстве", "On this device"],
  openFile: ["Импортировать файл проекта", "Import project file"],
  backupHelp: [
    "Проекты хранятся в этом браузере. Экспортируйте файл для телефона или независимой резервной копии.",
    "Projects live in this browser. Export a file for your phone or an independent backup.",
  ],
  noSaved: ["Сохранённых проектов пока нет.", "No saved projects yet."],
  projectName: ["Название проекта", "Project name"],
  untitled: ["Новая площадка", "New venue"],
  save: ["Сохранить на устройстве", "Save on device"],
  export: ["Экспорт проекта", "Export project"],
  fieldBtn: ["Посмотреть на площадке", "View on site"],
  topView: ["Вид сверху", "Top view"],
  threeView: ["Вид в 3D", "3D view"],
  fit: ["Вся площадка", "Fit site"],
  focus: ["К объекту", "Focus object"],
  objects: ["Объекты", "Objects"],
  library: ["Модель", "Model"],
  add: ["Добавить экземпляр", "Add instance"],
  modelFile: ["Импорт GLB", "Import GLB"],
  modelHelp: [
    "Статичная модель GLB со встроенными ресурсами, до 16 МиБ. Импорт добавляет первый экземпляр.",
    "Static GLB with embedded assets, up to 16 MiB. Import places the first instance.",
  ],
  selection: ["Выбранный объект", "Selected object"],
  none: ["Нет объектов", "No objects"],
  objectName: ["Название объекта", "Object name"],
  m: ["м", "m"],
  width: ["Ширина, м", "Width, m"],
  height: ["Высота, м", "Height, m"],
  depth: ["Глубина, м", "Depth, m"],
  rotation: ["Поворот, °", "Rotation, °"],
  apply: ["Применить", "Apply"],
  move: ["Поставить в точку", "Place at point"],
  remove: ["Удалить", "Delete"],
  planScale: ["План и масштаб", "Plan and scale"],
  planFile: ["Открыть план", "Open plan"],
  scale: ["Уточнить масштаб", "Calibrate scale"],
  planHelp: [
    "PNG, JPEG, WebP или PDF до 24 МиБ. Из PDF берётся первая страница. Другую страницу или CAD-чертёж экспортируйте отдельно в PDF или PNG.",
    "PNG, JPEG, WebP or PDF up to 24 MiB. PDF uses the first page. Export another page or a CAD drawing separately as PDF or PNG.",
  ],
  cancel: ["Отмена", "Cancel"],
  choose: ["Выбрать файл", "Choose file"],
  knownLength: ["Расстояние между точками, м", "Distance between points, m"],
  scaleEffect: [
    "Центры объектов останутся на тех же местах изображения. Расстояния между ними изменятся, введённые габариты в метрах сохранятся.",
    "Object centres stay on the same image positions. Distances between them change, while object dimensions in metres stay fixed.",
  ],
  startAR: ["Начать AR", "Start AR"],
  backPlan: ["Вернуться к плану", "Return to plan"],
  open3D: ["Открыть в 3D", "Open in 3D"],
  fieldHelp: [
    "Встаньте там, где хотите разместить центр плана (0, 0), и посмотрите прямо перед собой. При запуске AR эта точка окажется у ваших ног, а верх плана — впереди.",
    "Stand where you want the plan origin (0, 0) and look straight ahead. When AR starts, the origin is at your feet and the top of the plan points forward.",
  ],
  fieldList: ["Объекты · расстояние от начала плана", "Objects · distance from the plan origin"],
  stage: ["Сцена", "Stage"],
  marquee: ["Шатёр", "Marquee"],
  tent: ["Палатка", "Tent"],
  dirty: ["Есть несохранённые изменения", "Unsaved changes"],
  saved: ["Сохранено на устройстве", "Saved on device"],
  exported: [
    "Файл проекта подготовлен для скачивания.",
    "Project file is ready to download.",
  ],
  imported: [
    "Открыта отдельная копия проекта.",
    "Opened a separate copy of the project.",
  ],
  loading: ["Открываем файл…", "Opening file…"],
  localMissing: [
    "Локальное хранилище недоступно. Используйте экспорт.",
    "Device storage is unavailable. Use export.",
  ],
  noPlan: [
    "Без подложки. Сетка и габариты в метрах.",
    "No background plan. Grid and dimensions are in metres.",
  ],
  unchecked: ["Масштаб не проверен", "Scale unverified"],
  checkedScale: ["Масштаб уточнён", "Scale calibrated"],
  page: ["страница", "page"],
  grid: ["Шаг сетки", "Grid spacing"],
  perPixel: ["м/пикс.", "m/pixel"],
  panHelp: [
    "Тяните для обзора. Нажмите объект для выбора.",
    "Drag to pan. Tap an object to select it.",
  ],
  orbitHelp: [
    "Тяните для вращения, двумя пальцами меняйте обзор.",
    "Drag to orbit. Use two fingers to pan or zoom.",
  ],
  placeHelp: [
    "Укажите новое место выбранного объекта.",
    "Point to the new location of the selected object.",
  ],
  pointOne: [
    "Укажите первую точку известного отрезка.",
    "Tap the first end of a known distance.",
  ],
  pointTwo: [
    "Укажите вторую точку отрезка.",
    "Tap the other end of the distance.",
  ],
  distance: ["До ближайшего центра", "Nearest centre"],
  checking: ["Проверяем доступность AR…", "Checking AR availability…"],
  noXR: [
    "Пространственный AR недоступен. Откройте план или 3D.",
    "Spatial AR unavailable. Open the plan or 3D view.",
  ],
  xrReady: ["AR доступен. Для просмотра разрешите доступ к камере при запуске.", "AR is available. Allow camera access when starting."],
  needHTTPS: [
    "Для датчиков требуется HTTPS или localhost.",
    "Sensors require HTTPS or localhost.",
  ],
  xrTracking: ["AR · положение отслеживается", "AR · tracking position"],
  lookForward: ["Посмотрите прямо перед собой, чтобы задать направление плана.", "Look straight ahead to set the plan direction."],
  lostPose: [
    "Положение камеры неизвестно. Модели скрыты до восстановления отслеживания.",
    "Camera tracking unavailable. Models are hidden until tracking returns.",
  ],
  resetXR: [
    "Система сбросила отслеживание. Сеанс завершён, проект сохранён в редакторе.",
    "Tracking origin reset. Session ended. Your layout remains in the editor.",
  ],
  xrEnded: [
    "Сеанс AR завершён. Можно продолжить в редакторе.",
    "AR session ended. Continue in the editor.",
  ],
  cameraDenied: [
    "Доступ к камере или AR отклонён. Откройте план или 3D.",
    "Camera or AR permission denied. Open the plan or 3D.",
  ],
  xrFailed: [
    "Не удалось начать AR с отслеживанием пола и доступными кнопками. Откройте 3D или план.",
    "Could not start AR with floor tracking and visible controls. Open 3D or the plan.",
  ],
  badProject: [
    "Повреждённый или неподдерживаемый проект.",
    "Damaged or unsupported project.",
  ],
  badFile: [
    "Не удалось прочитать файл. Проверьте формат и содержимое.",
    "Could not read the file. Check its format and content.",
  ],
  planType: [
    "Этот план не поддерживается. Экспортируйте его в PNG или PDF.",
    "Unsupported plan. Export it to PNG or PDF.",
  ],
  modelType: [
    "Выберите двоичный файл glTF 2.0 (.glb).",
    "Choose a binary glTF 2.0 (.glb) file.",
  ],
  staticOnly: [
    "Нужен статичный GLB с треугольниками без сжатия, анимации и сложных расширений.",
    "Use a static triangle GLB without compression, animation or advanced extensions.",
  ],
  embeddedOnly: [
    "Встройте геометрию и текстуры PNG/JPEG в один GLB.",
    "Embed geometry and PNG/JPEG textures in one GLB.",
  ],
  flatModel: [
    "У модели должны быть ненулевые ширина, высота и глубина.",
    "Model width, height and depth must all be positive.",
  ],
  largeFile: [
    "Файл слишком велик. Уменьшите разрешение или упростите модель.",
    "File is too large. Reduce the image resolution or simplify the model.",
  ],
  projectLarge: [
    "Проект превышает 96 МиБ. Уменьшите исходные файлы.",
    "Project exceeds 96 MiB. Reduce the source assets.",
  ],
  badGeo: [
    "Проверьте широту, долготу и азимут.",
    "Check latitude, longitude and bearing.",
  ],
  badScale: [
    "Укажите две разные точки и положительное расстояние.",
    "Choose two distinct points and a positive distance.",
  ],
  saveFailed: [
    "Сохранение не удалось. Экспортируйте проект в файл.",
    "Save failed. Export your project to a file.",
  ],
  saveConflict: [
    "В другой вкладке есть более новое сохранение. Экспортируйте эту версию отдельно.",
    "Another tab saved a newer version. Export this version separately.",
  ],
  noWebGL: [
    "3D недоступен в этом браузере. Открыт вид сверху.",
    "3D unavailable in this browser. Top view is open.",
  ],
  discard: [
    "Уйти без сохранения последних изменений?",
    "Leave without saving recent changes?",
  ],
  replacePlan: [
    "Заменить подложку? Положение объектов в метрах сохранится, масштаб новой подложки нужно проверить.",
    "Replace the background? Object positions in metres are kept. Check the scale of the new plan.",
  ],
  localOpen: ["Открыть", "Open"],
  offlineReady: ["Готово к открытию без сети", "Ready to open offline"],
};
export function message(key, lang) {
  return strings[key]?.[lang === "en" ? 1 : 0];
}
