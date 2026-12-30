// 繁體轉簡體（介面.md §1.8，架構.md §7.6 M10b）：只給畫面上「插件自己寫的字」用，不碰送給模型的提示詞。
// - 先換用詞（TERMS，照 DSH 的說法，長的先比），再逐字換（CHARS）。
// - ownText：插件寫死的文字（欄位名稱、說明），整句都轉。
// - messageText：後端送來的訊息，裡面可能夾著作者寫的名字，下面這些原樣保留：
//   「」『』〈〉和英文雙引號裡的內容、@{…}、階段 ID、判斷 ID、JSON 路徑、外部段落的標題。
// 後端新增訊息用到表裡沒有的字時，test/core/hans.test.mjs 會列出缺哪幾個字。

// 一個繁體字接一個簡體字
const CHAR_PAIRS = '權权遷迁況况灣湾籤签塊块後后於于丟丢並并佔占併并來来係系個个們们側侧偵侦備备傳传傷伤價价優优儲储兒儿內内兩两冊册別别刪删則则剛刚劇剧動动務务勝胜匯汇區区參参叢丛員员問问啟启單单嗎吗嘆叹圍围圖图執执報报場场壓压壞坏夠够夾夹寫写尋寻對对導导層层屬属帶带幣币幫帮幾几庫库廢废張张強强徑径從从復复態态慘惨慮虑憶忆應应戰战戲戏戶户採采換换揮挥搖摇擊击擋挡據据擲掷擴扩攔拦敗败敘叙敵敌數数斷断時时暫暂書书會会東东條条棄弃構构標标樣样樹树機机檔档檢检檻槛欄栏歷历歸归殺杀氣气決决沒没淨净減减測测湊凑準准潤润瀏浏灘滩為为烏乌無无熱热狀状獨独獲获現现環环產产畢毕畫画異异當当疊叠發发盡尽監监確确碼码種种稱称穫获筆笔節节範范簡简紀纪約约純纯級级細细組组結结絕绝絡络給给綁绑經经綱纲綴缀緒绪線线編编縮缩總总繞绕繼继續续義义聲声聽听脈脉脫脱與与舉举舊旧萊莱著着蓋盖薦荐藥药處处號号衝冲補补裡里製制複复見见規规視视覽览觸触訂订計计訊讯討讨記记設设診诊註注評评詞词詢询試试話话該该詳详誌志認认語语誤误說说誰谁調调談谈請请論论譯译議议讀读變变讓让負负貫贯費费貼贴資资較较載载輪轮輯辑輸输轉转辭辞迴回這这連连進进遊游運运過过達达遠远適适選选還还邊边針针鈕钮銅铜銜衔銷销錄录錢钱錯错鍵键鐘钟鑰钥鑽钻長长門门閃闪閉闭開开閒闲間间閘闸閱阅關关陣阵陳陈隊队階阶隨随險险隱隐雙双雜杂離离難难雲云靜静響响頁页項项順顺須须預预領领頭头頻频顆颗題题額额願愿類类顧顾顯显飾饰餘余館馆駐驻驟骤體体鬥斗麼么點点'

// 用詞對照：[繁體說法, DSH 的說法]。預設有兩個意思：酒館預設（preset）照樣叫预设，其他的是默认
const TERMS = [
  ['酒館預設', '酒馆预设'], ['預設條目', '预设条目'], ['預設佔位', '预设占位'], ['預設規則', '预设规则'], ['預設區', '预设区'],
  ['預設本身', '预设本身'], ['綁定的預設', '绑定的预设'], ['綁預設', '绑预设'], ['預設裡', '预设里'],
  ['預設 front', '预设 front'], ['預設 middle', '预设 middle'], ['預設 back', '预设 back'], ['預設不是', '预设不是'],
  ['預設', '默认'],
  ['恢復人物卡', '恢复人物卡'], ['復原', '恢复'], ['設定', '设置'], ['載入', '加载'], ['儲存', '保存'], ['呼叫', '调用'], ['快取', '缓存'],
  ['剪貼簿', '剪贴板'], ['匯入', '导入'], ['匯出', '导出'], ['物件', '对象'], ['陣列', '数组'], ['位元組', '字节'], ['字元', '字符'], ['字串', '字符串'],
  ['介面', '界面'], ['檔案', '文件'], ['資料夾', '文件夹'], ['參考資料', '参考资料'], ['資料', '数据'], ['資訊', '信息'], ['訊息', '消息'], ['搜尋', '搜索'],
  ['啟用', '启用'], ['函式', '函数'], ['迴圈', '循环'], ['逾時', '超时'], ['網路', '网络'], ['程式碼', '代码'], ['程式', '程序'], ['重新整理', '刷新'],
  ['視窗', '窗口'], ['支援', '支持'], ['串流', '流式'], ['即時', '实时'], ['使用者', '用户'], ['自訂', '自定义'], ['型別', '类型'], ['巢狀', '嵌套'],
  ['欄位', '字段'], ['運作', '运行'], ['進階', '高级'], ['檢視', '查看'], ['內建', '内置'], ['透過', '通过'], ['回覆', '回复'], ['引導詞', '引导词'],
  ['紀錄', '记录'], ['潤飾', '润色'], ['套用', '应用'], ['建立', '创建'], ['偵測', '检测'], [' 筆', ' 条'], ['回報', '反馈'], ['一列', '一行'], ['這列', '这行'], ['後台', '后台'],
]

const CHARS = new Map()
for (let index = 0; index < CHAR_PAIRS.length; index += 2) CHARS.set(CHAR_PAIRS[index], CHAR_PAIRS[index + 1])
const TERM_MAP = new Map(TERMS)
const TERM_RE = new RegExp(TERMS.map(item => item[0]).sort((a, b) => b.length - a.length).join('|'), 'g')
const HAN_RE = /[\u4e00-\u9fff]/g

/** 整句轉簡體。 */
export function toHans(text) {
  // 換過的用詞已經是簡體，逐字換時不會再變
  return String(text).replace(TERM_RE, term => TERM_MAP.get(term)).replace(HAN_RE, char => CHARS.get(char) || char)
}

const OPEN = { '「': '」', '『': '』', '〈': '〉' }
// 沒有引號包住、但也是作者寫的東西：外部段落標題、階段 ID、判斷 ID、點開頭或中間有點的路徑（mvu.主角.體力、@.數量、材料[0].from）
const PATH = '(?:@|[\\p{L}_$][\\p{L}\\p{N}_$]*)(?:\\[[^\\]\\s]*\\]|\\.(?=[\\p{L}\\p{N}_$*])[\\p{L}\\p{N}_$*]+)+'
const KEEP_RE = new RegExp('(?<title>外部段落：).+|(?<id>(?:階段|判定|判斷) )[^\\s：（），、。；]+|@\\{[^}]*\\}|' + PATH, 'gu')

function convertOpen(text) {
  let out = ''
  let last = 0
  for (const match of text.matchAll(KEEP_RE)) {
    const lead = match.groups.title || match.groups.id || ''
    out += toHans(text.slice(last, match.index) + lead) + match[0].slice(lead.length)
    last = match.index + match[0].length
  }
  return out + toHans(text.slice(last))
}

/** 後端訊息轉簡體：引號裡的內容和路徑原樣保留；引號沒關時，後面全部保留。 */
export function messageToHans(text) {
  const source = String(text)
  let out = ''
  let start = 0
  let index = 0
  while (index < source.length) {
    if (source[index] === '"') {
      // 英文雙引號（JSON 寫法的值）；沒有配對就當一般字
      const quoted = /^"(?:[^"\\]|\\.)*"/.exec(source.slice(index))
      if (!quoted) { index++; continue }
      out += convertOpen(source.slice(start, index)) + quoted[0]
      index += quoted[0].length
      start = index
      continue
    }
    const close = OPEN[source[index]]
    if (!close) { index++; continue }
    const open = source[index]
    let depth = 1
    let end = index + 1
    while (end < source.length && depth) {
      if (source[end] === open) depth++
      else if (source[end] === close) depth--
      end++
    }
    out += convertOpen(source.slice(start, index)) + source.slice(index, end)
    start = end
    index = end
  }
  return out + convertOpen(source.slice(start))
}
