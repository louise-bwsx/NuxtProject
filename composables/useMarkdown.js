import MarkdownIt from "markdown-it"

// 配置 markdown-it（模組層級只建立一次）
const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
})

// 顯示md裡面的圖片
const originalImageRender = md.renderer.rules.image
md.renderer.rules.image = function (tokens, idx, options, env, renderer) {
  const token = tokens[idx]
  const src = token.attrs[token.attrIndex("src")][1]

  // 20270101 使用cloudflare tunnels後這邊有大改
  // 為了讓dev production都看到同一個圖片
  // 圖片由 API host 提供；兼容舊筆記中指向 www host 的圖片網址。
  const apiBaseUrl = import.meta.env.VITE_BASE_URL
  let imageSrc = src
  if (src.startsWith("/static/images/")) {
    imageSrc = `${apiBaseUrl}${src}`
  } else if (/^https?:\/\/www\.louise\.tw\/static\/images\//.test(src)) {
    imageSrc = src.replace(/^https?:\/\/www\.louise\.tw/, apiBaseUrl)
  } else if (src.startsWith("http://localhost:5001")) {
    imageSrc = src.replace("http://localhost:5001", apiBaseUrl)
  }
  token.attrs[token.attrIndex("src")][1] = imageSrc

  return originalImageRender
    ? originalImageRender(tokens, idx, options, env, renderer)
    : renderer.renderToken(tokens, idx, options)
}

// source: ref / getter / 字串
export const useMarkdown = (source) => {
  // 計算渲染後的 HTML
  const html = computed(() => {
    const text = toValue(source)
    return text ? md.render(text) : ""
  })

  return { html }
}
