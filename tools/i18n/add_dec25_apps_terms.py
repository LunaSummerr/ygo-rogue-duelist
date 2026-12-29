"""Dec 25: the Tag final duel's deck step (tag-finale.js), the desktop apps' Automatic Updates switch
(desktop-auto-update.js) and the full mod storage messages (mod-storage.js, mod-manager.js), in all 12 languages.

After this, run tools/i18n/build_bundles.py (the release build does). Existing translations are never overwritten.
Re-running changes nothing.
usage: add_dec25_apps_terms.py"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
from safe_write import (
    write_text,
)  # a plain write fails while a scanner maps the file (Errno 22)

LANGS = ("de", "es", "fr", "it", "pt", "ja", "ko", "zh", "zh-tw", "ar", "tr", "id")
CTX = "Dec 25, Tag final duel decks, Automatic Updates, mod storage"
# English: (de, es, fr, it, pt, ja, ko, zh, zh-tw, ar, tr, id)
TERMS = {
    "Prepare your deck": (
        "Bereite dein Deck vor",
        "Prepara tu Deck",
        "Prépare ton Deck",
        "Prepara il tuo Deck",
        "Prepare seu Deck",
        "デッキを準備しよう",
        "덱을 준비하세요",
        "准备你的卡组",
        "準備你的牌組",
        "جهّز مجموعتك",
        "Desteni hazırla",
        "Siapkan deck-mu",
    ),
    "No relics in this duel.": (
        "Keine Relikte in diesem Duell.",
        "Sin reliquias en este duelo.",
        "Aucune relique dans ce duel.",
        "Nessuna reliquia in questo duello.",
        "Sem relíquias neste duelo.",
        "このデュエルではレリックを使いません。",
        "이번 듀얼에는 유물이 없습니다.",
        "本场决斗不使用遗物。",
        "本場決鬥不使用遺物。",
        "لا آثار في هذه المبارزة.",
        "Bu düelloda yadigâr yok.",
        "Tanpa relik di duel ini.",
    ),
    "Each player uses the relics they drafted.": (
        "Jeder Spieler nutzt die Relikte, die er gedraftet hat.",
        "Cada jugador usa las reliquias que eligió en el draft.",
        "Chaque joueur utilise les reliques qu'il a draftées.",
        "Ogni giocatore usa le reliquie che ha scelto nel draft.",
        "Cada jogador usa as relíquias que escolheu no draft.",
        "各プレイヤーはドラフトで選んだレリックを使います。",
        "각 플레이어는 드래프트한 유물을 사용합니다.",
        "每位玩家使用自己轮抽到的遗物。",
        "每位玩家使用自己輪抽到的遺物。",
        "يستخدم كل لاعب الآثار التي اختارها.",
        "Her oyuncu kendi seçtiği yadigârları kullanır.",
        "Setiap pemain memakai relik yang ia draft.",
    ),
    "Both players use every relic of the team.": (
        "Beide Spieler nutzen alle Relikte des Teams.",
        "Ambos jugadores usan todas las reliquias del equipo.",
        "Les deux joueurs utilisent toutes les reliques de l'équipe.",
        "Entrambi i giocatori usano tutte le reliquie della squadra.",
        "Os dois jogadores usam todas as relíquias da equipe.",
        "両プレイヤーがチームのすべてのレリックを使います。",
        "두 플레이어 모두 팀의 모든 유물을 사용합니다.",
        "双方玩家都使用队伍的全部遗物。",
        "雙方玩家都使用隊伍的全部遺物。",
        "يستخدم اللاعبان كل آثار الفريق.",
        "İki oyuncu da takımın tüm yadigârlarını kullanır.",
        "Kedua pemain memakai semua relik tim.",
    ),
    "Main Deck:": (
        "Main Deck:",
        "Deck Principal:",
        "Main Deck :",
        "Main Deck:",
        "Deck Principal:",
        "メインデッキ：",
        "메인 덱:",
        "主卡组：",
        "主牌組：",
        "المجموعة الرئيسية:",
        "Ana Deste:",
        "Main Deck:",
    ),
    "Your opponent is ready.": (
        "Dein Gegner ist bereit.",
        "Tu adversario está listo.",
        "Ton adversaire est prêt.",
        "Il tuo avversario è pronto.",
        "Seu oponente está pronto.",
        "相手は準備完了です。",
        "상대가 준비되었습니다.",
        "你的对手已准备好。",
        "你的對手已準備好。",
        "خصمك جاهز.",
        "Rakibin hazır.",
        "Lawanmu sudah siap.",
    ),
    "The duel starts when both players are ready.": (
        "Das Duell beginnt, wenn beide Spieler bereit sind.",
        "El duelo empieza cuando ambos jugadores estén listos.",
        "Le duel commence quand les deux joueurs sont prêts.",
        "Il duello inizia quando entrambi i giocatori sono pronti.",
        "O duelo começa quando os dois jogadores estiverem prontos.",
        "両プレイヤーの準備ができるとデュエルが始まります。",
        "두 플레이어가 모두 준비되면 듀얼이 시작됩니다.",
        "双方玩家都准备好后决斗开始。",
        "雙方玩家都準備好後決鬥開始。",
        "تبدأ المبارزة عندما يصبح اللاعبان جاهزين.",
        "İki oyuncu da hazır olunca düello başlar.",
        "Duel dimulai saat kedua pemain siap.",
    ),
    "The duel starts in {0} s.": (
        "Das Duell beginnt in {0} s.",
        "El duelo empieza en {0} s.",
        "Le duel commence dans {0} s.",
        "Il duello inizia tra {0} s.",
        "O duelo começa em {0} s.",
        "あと{0}秒でデュエルが始まります。",
        "{0}초 후 듀얼이 시작됩니다.",
        "决斗将在{0}秒后开始。",
        "決鬥將在{0}秒後開始。",
        "تبدأ المبارزة خلال {0} ث.",
        "Düello {0} sn içinde başlıyor.",
        "Duel dimulai dalam {0} dtk.",
    ),
    "Ready to duel": (
        "Bereit zum Duell",
        "Listo para el duelo",
        "Prêt pour le duel",
        "Pronto al duello",
        "Pronto para o duelo",
        "デュエルの準備完了",
        "듀얼 준비 완료",
        "准备决斗",
        "準備決鬥",
        "جاهز للمبارزة",
        "Düelloya hazırım",
        "Siap berduel",
    ),
    "You are ready · tapping a card cancels it": (
        "Du bist bereit · Tippen auf eine Karte nimmt das zurück",
        "Estás listo · tocar una carta lo cancela",
        "Tu es prêt · toucher une carte l'annule",
        "Sei pronto · toccare una carta annulla",
        "Você está pronto · tocar em uma carta cancela",
        "準備完了・カードをタップすると取り消します",
        "준비 완료 · 카드를 탭하면 취소됩니다",
        "你已准备好 · 点击卡片会取消",
        "你已準備好 · 點擊卡片會取消",
        "أنت جاهز · لمس بطاقة يلغي ذلك",
        "Hazırsın · bir karta dokunmak iptal eder",
        "Kamu siap · mengetuk kartu membatalkannya",
    ),
    "Remove the extra copies, then press Ready to duel.": (
        "Entferne die überzähligen Kopien und drücke dann „Bereit zum Duell“.",
        "Quita las copias de más y pulsa «Listo para el duelo».",
        "Retire les exemplaires en trop, puis appuie sur « Prêt pour le duel ».",
        "Togli le copie in più, poi premi «Pronto al duello».",
        "Remova as cópias extras e pressione “Pronto para o duelo”.",
        "余分なカードを外してから「デュエルの準備完了」を押してください。",
        "초과한 카드를 뺀 다음 ‘듀얼 준비 완료’를 누르세요.",
        "移除多余的卡，然后按“准备决斗”。",
        "移除多餘的卡，然後按「準備決鬥」。",
        "أزل النسخ الزائدة ثم اضغط «جاهز للمبارزة».",
        "Fazla kopyaları çıkar, sonra “Düelloya hazırım” düğmesine bas.",
        "Buang salinan berlebih, lalu tekan “Siap berduel”.",
    ),
    "Automatic Updates": (
        "Automatische Updates",
        "Actualizaciones automáticas",
        "Mises à jour automatiques",
        "Aggiornamenti automatici",
        "Atualizações automáticas",
        "自動アップデート",
        "자동 업데이트",
        "自动更新",
        "自動更新",
        "التحديثات التلقائية",
        "Otomatik Güncellemeler",
        "Pembaruan Otomatis",
    ),
    "Downloads new versions in the background. Off, the game only looks for updates when you press Check for Updates. An update that is already downloaded still installs. Online play needs the latest version.": (
        "Lädt neue Versionen im Hintergrund herunter. Ausgeschaltet sucht das Spiel nur nach Updates, wenn du auf „Nach Updates suchen“ drückst. Ein schon heruntergeladenes Update wird trotzdem installiert. Online-Spiele brauchen die neueste Version.",
        "Descarga las versiones nuevas en segundo plano. Si lo desactivas, el juego solo busca actualizaciones cuando pulsas «Buscar actualizaciones». Una actualización ya descargada se instala igualmente. Para jugar en línea hace falta la última versión.",
        "Télécharge les nouvelles versions en arrière-plan. Désactivé, le jeu ne cherche des mises à jour que si tu appuies sur « Rechercher des mises à jour ». Une mise à jour déjà téléchargée s'installe quand même. Le jeu en ligne demande la dernière version.",
        "Scarica le nuove versioni in background. Se è disattivato, il gioco cerca aggiornamenti solo quando premi «Cerca aggiornamenti». Un aggiornamento già scaricato viene comunque installato. Per giocare online serve l'ultima versione.",
        "Baixa novas versões em segundo plano. Desligado, o jogo só procura atualizações quando você pressiona “Procurar Atualizações”. Uma atualização já baixada ainda é instalada. O jogo online precisa da versão mais recente.",
        "新しいバージョンをバックグラウンドでダウンロードします。オフにすると、「アップデートを確認」を押したときだけ更新を確認します。ダウンロード済みの更新はそのままインストールされます。オンラインプレイには最新バージョンが必要です。",
        "새 버전을 백그라운드에서 다운로드합니다. 끄면 ‘업데이트 확인’을(를) 누를 때만 업데이트를 확인합니다. 이미 다운로드한 업데이트는 그대로 설치됩니다. 온라인 플레이에는 최신 버전이 필요합니다.",
        "在后台下载新版本。关闭后，只有按下“检查更新”时游戏才会查找更新。已下载的更新仍会安装。在线游玩需要最新版本。",
        "在背景下載新版本。關閉後，只有按下「檢查更新」時遊戲才會尋找更新。已下載的更新仍會安裝。線上遊玩需要最新版本。",
        "ينزّل الإصدارات الجديدة في الخلفية. عند إيقافه، لا تبحث اللعبة عن تحديثات إلا عندما تضغط «التحقق من وجود تحديثات». التحديث الذي تم تنزيله يُثبَّت على أي حال. اللعب عبر الإنترنت يحتاج إلى أحدث إصدار.",
        "Yeni sürümleri arka planda indirir. Kapalıyken oyun yalnızca “Güncellemeleri Denetle” düğmesine bastığında güncelleme arar. İndirilmiş bir güncelleme yine de kurulur. Çevrimiçi oyun için en son sürüm gerekir.",
        "Mengunduh versi baru di latar belakang. Jika mati, game hanya mencari pembaruan saat kamu menekan “Periksa Pembaruan”. Pembaruan yang sudah diunduh tetap dipasang. Bermain online membutuhkan versi terbaru.",
    ),
    "Could not save this setting. Try again later.": (
        "Diese Einstellung konnte nicht gespeichert werden. Versuche es später noch einmal.",
        "No se pudo guardar este ajuste. Inténtalo más tarde.",
        "Impossible d'enregistrer ce réglage. Réessaie plus tard.",
        "Impossibile salvare questa impostazione. Riprova più tardi.",
        "Não foi possível salvar esta configuração. Tente mais tarde.",
        "この設定を保存できませんでした。後でもう一度お試しください。",
        "이 설정을 저장할 수 없습니다. 나중에 다시 시도하세요.",
        "无法保存此设置。请稍后再试。",
        "無法儲存此設定。請稍後再試。",
        "تعذّر حفظ هذا الإعداد. حاول لاحقًا.",
        "Bu ayar kaydedilemedi. Daha sonra tekrar dene.",
        "Setelan ini tidak bisa disimpan. Coba lagi nanti.",
    ),
    "Free mod storage": (
        "Mod-Speicher freigeben",
        "Liberar espacio de mods",
        "Libérer l'espace des mods",
        "Libera spazio dei mod",
        "Liberar espaço dos mods",
        "Modの保存領域を空ける",
        "모드 저장 공간 비우기",
        "清理模组存储空间",
        "清理模組儲存空間",
        "تفريغ مساحة التعديلات",
        "Mod alanını boşalt",
        "Kosongkan penyimpanan mod",
    ),
    "Free mod storage…": (
        "Mod-Speicher freigeben…",
        "Liberar espacio de mods…",
        "Libérer l'espace des mods…",
        "Libera spazio dei mod…",
        "Liberar espaço dos mods…",
        "Modの保存領域を空ける…",
        "모드 저장 공간 비우기…",
        "清理模组存储空间…",
        "清理模組儲存空間…",
        "تفريغ مساحة التعديلات…",
        "Mod alanını boşalt…",
        "Kosongkan penyimpanan mod…",
    ),
    "The game's storage on this device is full, so mods cannot be read or saved. Choose Free mod storage… in the Mods window.": (
        "Der Speicher des Spiels auf diesem Gerät ist voll, deshalb können Mods weder gelesen noch gespeichert werden. Wähle „Mod-Speicher freigeben…“ im Mods-Fenster.",
        "El almacenamiento del juego en este dispositivo está lleno, así que los mods no se pueden leer ni guardar. Elige «Liberar espacio de mods…» en la ventana de mods.",
        "Le stockage du jeu sur cet appareil est plein : les mods ne peuvent être ni lus ni enregistrés. Choisis « Libérer l'espace des mods… » dans la fenêtre des mods.",
        "Lo spazio del gioco su questo dispositivo è pieno, quindi i mod non possono essere letti né salvati. Scegli «Libera spazio dei mod…» nella finestra dei mod.",
        "O armazenamento do jogo neste dispositivo está cheio, então os mods não podem ser lidos nem salvos. Escolha “Liberar espaço dos mods…” na janela de mods.",
        "この端末のゲーム用保存領域がいっぱいのため、Modを読み込みも保存もできません。Mod画面で「Modの保存領域を空ける…」を選んでください。",
        "이 기기의 게임 저장 공간이 가득 차서 모드를 읽거나 저장할 수 없습니다. 모드 창에서 ‘모드 저장 공간 비우기…’를 선택하세요.",
        "此设备上的游戏存储空间已满，无法读取或保存模组。请在模组窗口中选择“清理模组存储空间…”。",
        "此裝置上的遊戲儲存空間已滿，無法讀取或儲存模組。請在模組視窗中選擇「清理模組儲存空間…」。",
        "مساحة تخزين اللعبة على هذا الجهاز ممتلئة، لذا لا يمكن قراءة التعديلات أو حفظها. اختر «تفريغ مساحة التعديلات…» في نافذة التعديلات.",
        "Oyunun bu cihazdaki depolama alanı dolu; modlar okunamıyor ve kaydedilemiyor. Mod penceresinde “Mod alanını boşalt…” seçeneğini seç.",
        "Penyimpanan game di perangkat ini penuh, jadi mod tidak bisa dibaca atau disimpan. Pilih “Kosongkan penyimpanan mod…” di jendela Mod.",
    ),
    "The storage for mods is nearly full or cannot be read.": (
        "Der Speicher für Mods ist fast voll oder kann nicht gelesen werden.",
        "El almacenamiento de mods está casi lleno o no se puede leer.",
        "Le stockage des mods est presque plein ou illisible.",
        "Lo spazio per i mod è quasi pieno o non può essere letto.",
        "O armazenamento de mods está quase cheio ou não pode ser lido.",
        "Modの保存領域がほぼいっぱいか、読み込めません。",
        "모드 저장 공간이 거의 찼거나 읽을 수 없습니다.",
        "模组存储空间即将用满或无法读取。",
        "模組儲存空間即將用滿或無法讀取。",
        "مساحة التعديلات شبه ممتلئة أو لا يمكن قراءتها.",
        "Mod alanı neredeyse dolu veya okunamıyor.",
        "Penyimpanan mod hampir penuh atau tidak bisa dibaca.",
    ),
    "Card pictures only": (
        "Nur Kartenbilder",
        "Solo imágenes de cartas",
        "Images de cartes seulement",
        "Solo immagini delle carte",
        "Só imagens de cartas",
        "カード画像のみ",
        "카드 이미지만",
        "仅卡片图片",
        "僅卡片圖片",
        "صور البطاقات فقط",
        "Yalnızca kart resimleri",
        "Hanya gambar kartu",
    ),
    "Deletes the card pictures downloaded for mods. They are downloaded again when needed.": (
        "Löscht die für Mods heruntergeladenen Kartenbilder. Sie werden bei Bedarf erneut heruntergeladen.",
        "Borra las imágenes de cartas descargadas para los mods. Se vuelven a descargar cuando hacen falta.",
        "Supprime les images de cartes téléchargées pour les mods. Elles sont retéléchargées si besoin.",
        "Elimina le immagini delle carte scaricate per i mod. Vengono riscaricate quando servono.",
        "Apaga as imagens de cartas baixadas para os mods. Elas são baixadas de novo quando necessário.",
        "Mod用にダウンロードしたカード画像を削除します。必要になると再びダウンロードします。",
        "모드용으로 다운로드한 카드 이미지를 삭제합니다. 필요하면 다시 다운로드합니다.",
        "删除为模组下载的卡片图片。需要时会重新下载。",
        "刪除為模組下載的卡片圖片。需要時會重新下載。",
        "يحذف صور البطاقات التي نُزّلت للتعديلات. تُنزَّل مجددًا عند الحاجة.",
        "Modlar için indirilen kart resimlerini siler. Gerektiğinde yeniden indirilir.",
        "Menghapus gambar kartu yang diunduh untuk mod. Gambar diunduh lagi saat dibutuhkan.",
    ),
    "All mods": (
        "Alle Mods",
        "Todos los mods",
        "Tous les mods",
        "Tutti i mod",
        "Todos os mods",
        "すべてのMod",
        "모든 모드",
        "所有模组",
        "所有模組",
        "كل التعديلات",
        "Tüm modlar",
        "Semua mod",
    ),
    "Deletes every installed mod with its files, the downloaded card pictures and the mods' update notes. Install a mod again to play it.": (
        "Löscht jeden installierten Mod mit seinen Dateien, die heruntergeladenen Kartenbilder und die Update-Hinweise der Mods. Installiere einen Mod erneut, um ihn zu spielen.",
        "Borra todos los mods instalados con sus archivos, las imágenes de cartas descargadas y las notas de actualización de los mods. Instala un mod otra vez para jugarlo.",
        "Supprime tous les mods installés avec leurs fichiers, les images de cartes téléchargées et les notes de mise à jour des mods. Réinstalle un mod pour y jouer.",
        "Elimina ogni mod installato con i suoi file, le immagini delle carte scaricate e le note di aggiornamento dei mod. Installa di nuovo un mod per giocarlo.",
        "Apaga todos os mods instalados com seus arquivos, as imagens de cartas baixadas e as notas de atualização dos mods. Instale um mod de novo para jogá-lo.",
        "インストール済みのすべてのModとそのファイル、ダウンロードしたカード画像、Modの更新情報を削除します。遊ぶにはModをもう一度インストールしてください。",
        "설치된 모든 모드와 그 파일, 다운로드한 카드 이미지, 모드 업데이트 안내를 삭제합니다. 모드를 플레이하려면 다시 설치하세요.",
        "删除所有已安装的模组及其文件、已下载的卡片图片和模组更新说明。要游玩模组请重新安装。",
        "刪除所有已安裝的模組及其檔案、已下載的卡片圖片和模組更新說明。要遊玩模組請重新安裝。",
        "يحذف كل تعديل مثبّت مع ملفاته، وصور البطاقات المنزّلة، وملاحظات تحديث التعديلات. ثبّت التعديل مجددًا للعب به.",
        "Yüklü tüm modları dosyalarıyla, indirilen kart resimlerini ve modların güncelleme notlarını siler. Oynamak için modu yeniden kur.",
        "Menghapus semua mod terpasang beserta filenya, gambar kartu yang diunduh, dan catatan pembaruan mod. Pasang lagi mod untuk memainkannya.",
    ),
    "Your saves, save copies, separate mod saves and replays stay. This cannot be undone, and the game restarts.": (
        "Deine Spielstände, Sicherungskopien, eigenen Mod-Spielstände und Replays bleiben. Das kann nicht rückgängig gemacht werden, und das Spiel startet neu.",
        "Tus partidas, copias de guardado, partidas separadas de mods y repeticiones se quedan. No se puede deshacer, y el juego se reinicia.",
        "Tes sauvegardes, copies de sauvegarde, sauvegardes séparées des mods et replays restent. C'est irréversible, et le jeu redémarre.",
        "I tuoi salvataggi, le copie, i salvataggi separati dei mod e i replay restano. Non si può annullare e il gioco si riavvia.",
        "Seus saves, cópias de save, saves separados de mods e replays ficam. Isso não pode ser desfeito, e o jogo reinicia.",
        "セーブ、セーブのコピー、Mod専用セーブ、リプレイは残ります。この操作は取り消せず、ゲームは再起動します。",
        "세이브, 세이브 사본, 모드 전용 세이브, 리플레이는 그대로 남습니다. 되돌릴 수 없으며 게임이 다시 시작됩니다.",
        "你的存档、存档副本、模组独立存档和回放都会保留。此操作无法撤销，游戏会重新启动。",
        "你的存檔、存檔副本、模組獨立存檔和重播都會保留。此操作無法復原，遊戲會重新啟動。",
        "تبقى حفظاتك ونسخها وحفظات التعديلات المنفصلة والإعادات. لا يمكن التراجع عن هذا، وستُعاد اللعبة تشغيلها.",
        "Kayıtların, kayıt kopyaların, ayrı mod kayıtların ve tekrarların kalır. Bu geri alınamaz ve oyun yeniden başlar.",
        "Save, salinan save, save mod terpisah, dan replay-mu tetap ada. Ini tidak bisa dibatalkan, dan game dimulai ulang.",
    ),
    "Delete card pictures": (
        "Kartenbilder löschen",
        "Borrar imágenes de cartas",
        "Supprimer les images de cartes",
        "Elimina immagini delle carte",
        "Apagar imagens de cartas",
        "カード画像を削除",
        "카드 이미지 삭제",
        "删除卡片图片",
        "刪除卡片圖片",
        "حذف صور البطاقات",
        "Kart resimlerini sil",
        "Hapus gambar kartu",
    ),
    "Delete all mods": (
        "Alle Mods löschen",
        "Borrar todos los mods",
        "Supprimer tous les mods",
        "Elimina tutti i mod",
        "Apagar todos os mods",
        "すべてのModを削除",
        "모든 모드 삭제",
        "删除所有模组",
        "刪除所有模組",
        "حذف كل التعديلات",
        "Tüm modları sil",
        "Hapus semua mod",
    ),
    "The card pictures could not be deleted. Restart the game and try again.": (
        "Die Kartenbilder konnten nicht gelöscht werden. Starte das Spiel neu und versuche es noch einmal.",
        "No se pudieron borrar las imágenes de cartas. Reinicia el juego e inténtalo de nuevo.",
        "Impossible de supprimer les images de cartes. Redémarre le jeu et réessaie.",
        "Impossibile eliminare le immagini delle carte. Riavvia il gioco e riprova.",
        "Não foi possível apagar as imagens de cartas. Reinicie o jogo e tente de novo.",
        "カード画像を削除できませんでした。ゲームを再起動してもう一度お試しください。",
        "카드 이미지를 삭제할 수 없습니다. 게임을 다시 시작한 뒤 시도하세요.",
        "无法删除卡片图片。请重启游戏后再试。",
        "無法刪除卡片圖片。請重新啟動遊戲後再試。",
        "تعذّر حذف صور البطاقات. أعد تشغيل اللعبة وحاول مجددًا.",
        "Kart resimleri silinemedi. Oyunu yeniden başlatıp tekrar dene.",
        "Gambar kartu tidak bisa dihapus. Mulai ulang game lalu coba lagi.",
    ),
    "The mods could not be removed. Restart the game and try again.": (
        "Die Mods konnten nicht entfernt werden. Starte das Spiel neu und versuche es noch einmal.",
        "No se pudieron quitar los mods. Reinicia el juego e inténtalo de nuevo.",
        "Impossible de retirer les mods. Redémarre le jeu et réessaie.",
        "Impossibile rimuovere i mod. Riavvia il gioco e riprova.",
        "Não foi possível remover os mods. Reinicie o jogo e tente de novo.",
        "Modを削除できませんでした。ゲームを再起動してもう一度お試しください。",
        "모드를 제거할 수 없습니다. 게임을 다시 시작한 뒤 시도하세요.",
        "无法移除模组。请重启游戏后再试。",
        "無法移除模組。請重新啟動遊戲後再試。",
        "تعذّرت إزالة التعديلات. أعد تشغيل اللعبة وحاول مجددًا.",
        "Modlar kaldırılamadı. Oyunu yeniden başlatıp tekrar dene.",
        "Mod tidak bisa dihapus. Mulai ulang game lalu coba lagi.",
    ),
}


def add_ui(lang, text):
    """A data/i18n/ui/<lang>.json text with the missing terms added (unchanged if none are missing)."""
    table = json.loads(text)
    index = LANGS.index(lang)
    fresh = {key: values[index] for key, values in TERMS.items() if key not in table}
    if not fresh:
        return text
    table.update(fresh)
    return json.dumps(table, ensure_ascii=False, indent=1) + "\n"


def add_catalog(text):
    """A data/i18n/catalog.json text with the missing rows added (unchanged if none are missing)."""
    rows = json.loads(text)
    known = {r["en"] for r in rows}
    fresh = [key for key in TERMS if key not in known]
    if not fresh:
        return text
    for key in fresh:
        kind = "pattern" if "{0}" in key else "exact"
        rows.append({"group": "ui", "en": key, "kind": kind, "ctx": CTX})
    return json.dumps(rows, ensure_ascii=False, indent=1) + "\n"


def main():
    for values in TERMS.values():
        assert len(values) == len(LANGS), values[0]
    for lang in LANGS:
        path = ROOT / f"assets/data/i18n/ui/{lang}.json"
        old = path.read_text(encoding="utf8")
        new = add_ui(lang, old)
        if new != old:
            write_text(path, new, encoding="utf8", newline="\n")
    path = ROOT / "assets/data/i18n/catalog.json"
    old = path.read_text(encoding="utf8")
    new = add_catalog(old)
    if new != old:
        write_text(path, new, encoding="utf8", newline="\n")
    print("done")


if __name__ == "__main__":
    main()
