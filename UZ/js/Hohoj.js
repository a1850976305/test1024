// ignore
//@name:HoHoJ
//@webSite:https://hohoj.tv
//@version:1
//@remark:作者 Kai
//@codeID:
//@env:
//@isAV:1
//@deprecated:0
// ignore

// ignore
import {
    FilterLabel,
    FilterTitle,
    VideoClass,
    VideoSubclass,
    VideoDetail,
    RepVideoClassList,
    RepVideoSubclassList,
    RepVideoList,
    RepVideoDetail,
    RepVideoPlayUrl,
    UZArgs,
    UZSubclassVideoListArgs,
} from '../core/uzVideo.js'
import {
    UZUtils,
    ProData,
    ReqResponseType,
    ReqAddressType,
    req,
    getEnv,
    setEnv,
    goToVerify,
    openWebToBindEnv,
    toast,
    kIsDesktop,
    kIsAndroid,
    kIsIOS,
    kIsWindows,
    kIsMacOS,
    kIsTV,
    kLocale,
    kAppVersion,
    formatBackData,
} from '../core/uzUtils.js'
import { cheerio, Crypto, Encrypt, JSONbig } from '../core/uz3lib.js'
// ignore

const hohojUzHost = 'https://hohoj.tv'
const hohojUzUA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'

const appConfig = {
    _webSite: '',
    get webSite() {
        return this._webSite
    },
    set webSite(value) {
        this._webSite = value
    },
    _uzTag: '',
    get uzTag() {
        return this._uzTag
    },
    set uzTag(value) {
        this._uzTag = value
    },
}

const hohojUzCats = [
    { type_id: hohojUzHost + '/search?type=uncensored', type_name: '無碼', hasSubclass: false },
    { type_id: hohojUzHost + '/search?type=chinese', type_name: '中文字幕', hasSubclass: false },
    { type_id: hohojUzHost + '/search?type=censored', type_name: '有碼', hasSubclass: false },
    { type_id: hohojUzHost + '/search?type=europe', type_name: '歐美', hasSubclass: false },
    { type_id: hohojUzHost + '/all_models', type_name: '女優', hasSubclass: true },
]

async function hohojUzGet(url, referer) {
    const headers = { 'User-Agent': hohojUzUA }
    if (referer) headers['Referer'] = referer
    const res = await req(url, { headers: headers })
    if (!res || res.code !== 200) {
        throw new Error('请求失败 ' + (res ? res.code : '') + ' ' + url)
    }
    return typeof res.data === 'string' ? res.data : String(res.data || '')
}

function hohojUzStripTags(s) {
    return (s || '')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .trim()
}

function hohojUzParseCards(html) {
    const list = []
    const re = /<a href="\/video\?id=(\d+)">/g
    const seen = {}
    let m
    while ((m = re.exec(html)) !== null) {
        const id = m[1]
        if (seen[id]) continue
        seen[id] = 1
        const seg = html.slice(m.index, m.index + 2000)
        const picM = seg.match(/<img[^>]+src="(https?:\/\/[^"]+)"/)
        const titleM = seg.match(/<div class="video-item-title">([\s\S]*?)<\/div>/)
        const badgeM = seg.match(/<div class="video-item-badge">([^<]+)<\/div>/)
        const item = new VideoDetail()
        item.vod_id = hohojUzHost + '/video?id=' + id
        item.vod_name = titleM ? hohojUzStripTags(titleM[1]) : ''
        item.vod_pic = picM ? picM[1] : ''
        item.vod_remarks = badgeM ? badgeM[1].trim() : ''
        if (item.vod_name) list.push(item)
    }
    return list
}

function hohojUzIdFromUrl(url) {
    const s = String(url || '')
    const m = s.match(/[?&]id=(\d+)/) || s.match(/^(\d+)$/)
    return m ? m[1] : ''
}

async function getClassList(args) {
    const backData = new RepVideoClassList()
    try {
        backData.data = hohojUzCats.map((c) => {
            const item = new VideoClass()
            item.type_id = c.type_id
            item.type_name = c.type_name
            item.hasSubclass = c.hasSubclass
            return item
        })
    } catch (error) {
        backData.error = error.toString()
    }
    return JSON.stringify(backData)
}

async function getSubclassList(args) {
    const backData = new RepVideoSubclassList()
    try {
        const html = await hohojUzGet(hohojUzHost + '/all_models')
        const re = /<a class="hh-person model" href="(\/model\?id=\d+&name=[^"]+)">([\s\S]*?)<\/a>/g
        let m
        while ((m = re.exec(html)) !== null) {
            const nameM = m[2].match(/<div class="model-name">([^<]+)<\/div>/)
            const item = new VideoClass()
            item.type_id = hohojUzHost + m[1].replace(/&amp;/g, '&')
            item.type_name = nameM ? hohojUzStripTags(nameM[1]) : ''
            item.hasSubclass = false
            if (item.type_name) backData.data.class.push(item)
        }
        if (backData.data.class.length === 0) backData.error = '未获取到女優列表'
    } catch (error) {
        backData.error = error.toString()
    }
    return JSON.stringify(backData)
}

async function getVideoList(args) {
    const backData = new RepVideoList()
    try {
        const page = parseInt(args.page, 10) || 1
        const sep = String(args.url).indexOf('?') >= 0 ? '&' : '?'
        const html = await hohojUzGet(args.url + sep + 'p=' + page)
        backData.data = hohojUzParseCards(html)
        backData.total = backData.data.length
    } catch (error) {
        backData.error = error.toString()
    }
    return JSON.stringify(backData)
}

async function getSubclassVideoList(args) {
    const backData = new RepVideoList()
    try {
        const page = parseInt(args.page, 10) || 1
        const base = args.subclassId || args.url
        const sep = String(base).indexOf('?') >= 0 ? '&' : '?'
        const html = await hohojUzGet(base + sep + 'p=' + page)
        backData.data = hohojUzParseCards(html)
        backData.total = backData.data.length
    } catch (error) {
        backData.error = error.toString()
    }
    return JSON.stringify(backData)
}

async function getVideoDetail(args) {
    const backData = new RepVideoDetail()
    try {
        const id = hohojUzIdFromUrl(args.url)
        if (!id) throw new Error('详情地址无效')
        const html = await hohojUzGet(hohojUzHost + '/video?id=' + id)
        const title = (
            ((html.match(/<img hidden[^>]+alt="([^"]+)"/) || [])[1] ||
                (html.match(/<title>([^<]*)<\/title>/) || [])[1] ||
                '')
                .split('HoHoJ')[0]
                .replace(/\s*\|\s*[^|]*$/, '')
                .trim()
        )
        const actors = []
        const aRe = /href="\/model\?id=\d+&name=([^"]+)"/g
        let am
        while ((am = aRe.exec(html)) !== null) {
            const name = decodeURIComponent(am[1])
            if (actors.indexOf(name) < 0) actors.push(name)
        }
        const tags = []
        const tRe = /<a class="hh-chip"[^>]*>(?:<span[^>]*>#<\/span>)([^<]+)<\/a>/g
        let tm
        while ((tm = tRe.exec(html)) !== null) {
            const t = tm[1].trim()
            if (t && tags.indexOf(t) < 0) tags.push(t)
        }
        const dateM = html.match(/(\d{4})-\d{2}-\d{2}/)
        const picM =
            html.match(/<img hidden[^>]+src="(https?:\/\/[^"]+)"/) ||
            html.match(/og:image" content="([^"]+)"/)
        const item = new VideoDetail()
        item.vod_id = hohojUzHost + '/video?id=' + id
        item.vod_name = title
        item.vod_pic = picM ? picM[1] : ''
        item.vod_actor = actors.join(',')
        item.type_name = tags.slice(0, 8).join(',')
        item.vod_year = dateM ? dateM[1] : ''
        item.vod_content = title
        item.vod_play_from = 'HoHoJ'
        item.vod_play_url = '播放$' + hohojUzHost + '/embed?id=' + id
        backData.data = item
    } catch (error) {
        backData.error = error.toString()
    }
    return JSON.stringify(backData)
}

async function getVideoPlayUrl(args) {
    const backData = new RepVideoPlayUrl()
    try {
        const id = hohojUzIdFromUrl(args.url)
        const embedUrl = id ? hohojUzHost + '/embed?id=' + id : String(args.url)
        const html = await hohojUzGet(embedUrl, id ? hohojUzHost + '/video?id=' + id : '')
        const m = html.match(/<video[^>]+src="([^"]+)"/) || html.match(/var videoSrc = "([^"]+)"/)
        if (!m) throw new Error('未获取到播放地址')
        backData.data = m[1].replace(/ /g, '%20').replace(/&amp;/g, '&')
        backData.headers = { Referer: hohojUzHost + '/', 'User-Agent': hohojUzUA }
    } catch (error) {
        backData.error = error.toString()
    }
    return JSON.stringify(backData)
}

async function searchVideo(args) {
    const backData = new RepVideoList()
    try {
        const page = parseInt(args.page, 10) || 1
        const html = await hohojUzGet(
            hohojUzHost + '/search?text=' + encodeURIComponent(args.searchWord || '') + '&p=' + page
        )
        backData.data = hohojUzParseCards(html)
        backData.total = backData.data.length
    } catch (error) {
        backData.error = error.toString()
    }
    return JSON.stringify(backData)
}
