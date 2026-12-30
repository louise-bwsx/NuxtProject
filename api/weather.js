const placeCache = new Map()
const CACHE_TTL = 5 * 60 * 1000
const geocodingKey = import.meta.env.VITE_GOOGLE_WEATHER_API_KEY || ''
let mapsGeocoderPromise

const weatherCodes = {
  0: ['晴朗', 113], 1: ['大致晴朗', 113], 2: ['局部多雲', 116], 3: ['陰天', 122],
  45: ['有霧', 143], 48: ['霧凇', 248], 51: ['毛毛雨', 263], 53: ['毛毛雨', 266], 55: ['強烈毛毛雨', 281],
  56: ['凍雨', 185], 57: ['強烈凍雨', 185], 61: ['小雨', 296], 63: ['中雨', 302], 65: ['大雨', 308],
  66: ['凍雨', 185], 67: ['強烈凍雨', 185], 71: ['小雪', 326], 73: ['中雪', 332], 75: ['大雪', 338],
  77: ['雪粒', 350], 80: ['陣雨', 353], 81: ['中度陣雨', 356], 82: ['強烈陣雨', 359],
  85: ['陣雪', 368], 86: ['強烈陣雪', 371], 95: ['雷雨', 200], 96: ['雷雨伴隨冰雹', 392], 99: ['強烈雷雨伴隨冰雹', 395],
}

function weatherCondition(code) {
  const [text, icon] = weatherCodes[code] || ['多雲', 119]
  return { text, icon: `//cdn.weatherapi.com/weather/64x64/day/${icon}.png` }
}

function formatPlaceName(parts, fallback) {
  const country = parts.find(part => part.types.includes('country'))
  const isTaiwan = country?.short_name === 'TW'
  if (isTaiwan) {
    const city = parts.find(part => part.types.includes('administrative_area_level_1'))?.long_name
    const district = parts.find(part => part.types.includes('administrative_area_level_3'))?.long_name
      || parts.find(part => part.types.includes('administrative_area_level_2'))?.long_name
      || parts.find(part => part.types.includes('locality'))?.long_name
      || parts.find(part => part.types.includes('sublocality_level_1'))?.long_name
    if (city && district && city !== district) return `${city}${district}`
    return city || district || fallback
  }
  return parts.find(part => part.types.includes('locality'))?.long_name
    || parts.find(part => part.types.includes('postal_town'))?.long_name
    || parts.find(part => part.types.includes('administrative_area_level_2'))?.long_name
    || parts.find(part => part.types.includes('administrative_area_level_1'))?.long_name
    || fallback
}

async function geocode(query) {
  const decoded = decodeURIComponent(String(query)).trim()
  const coordinates = decoded.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/)
  if (coordinates) {
    const [latitude, longitude] = coordinates.slice(1).map(Number)
    // Coordinates are useful for the weather lookup, but should not become the
    // visible place name when reverse geocoding is unavailable.
    const fallback = { name: '目前位置', country: '', latitude, longitude }
    if (!geocodingKey) return fallback
    try {
      const { geocoder } = await loadGoogleGeocoder()
      const { results } = await geocoder.geocode({ location: { lat: latitude, lng: longitude }, language: 'zh-TW' })
      const result = results?.[0]
      const parts = result?.address_components || []
      const name = formatPlaceName(parts, result?.formatted_address || '')
      return {
        ...fallback,
        name: name || fallback.name,
        region: parts.find(part => part.types.includes('administrative_area_level_1'))?.long_name || '',
        country: parts.find(part => part.types.includes('country'))?.long_name || '',
      }
    } catch (error) {
      console.warn('[weather] reverse geocoding failed:', error?.message || error)
      return fallback
    }
  }

  if (!geocodingKey) throw new Error('請在 .env.local 設定 VITE_GOOGLE_WEATHER_API_KEY（需啟用 Geocoding API）')
  const { geocoder } = await loadGoogleGeocoder()
  const { results } = await geocoder.geocode({ address: decoded, language: 'zh-TW', region: 'TW' })
  const place = results?.[0]
  if (!place) throw new Error('找不到這個地區，請換個名稱再試')
  const parts = place.address_components || []
  const point = place.geometry.location
  return {
    name: formatPlaceName(parts, place.formatted_address),
    region: parts.find(part => part.types.includes('administrative_area_level_1'))?.long_name || '',
    country: parts.find(part => part.types.includes('country'))?.long_name || '',
    latitude: typeof point.lat === 'function' ? point.lat() : point.lat,
    longitude: typeof point.lng === 'function' ? point.lng() : point.lng,
  }
}

async function loadGoogleGeocoder() {
  if (!mapsGeocoderPromise) {
    mapsGeocoderPromise = (async () => {
      if (!window.google?.maps?.importLibrary) {
        const google = window.google ||= {}
        const maps = google.maps ||= {}
        const libraries = new Set()
        const params = new URLSearchParams({ key: geocodingKey, v: 'weekly', loading: 'async' })
        let scriptPromise

        maps.importLibrary = (library, ...args) => {
          libraries.add(library)
          scriptPromise ||= new Promise((resolve, reject) => {
            const script = document.createElement('script')
            params.set('libraries', [...libraries].join(','))
            params.set('callback', 'google.maps.__weatherMapsReady')
            maps.__weatherMapsReady = resolve
            script.src = `https://maps.googleapis.com/maps/api/js?${params}`
            script.async = true
            script.onerror = () => reject(new Error('Google Maps JavaScript API 載入失敗'))
            document.head.appendChild(script)
          })
          return scriptPromise.then(() => maps.importLibrary(library, ...args))
        }
      }

      const { Geocoder } = await window.google.maps.importLibrary('geocoding')
      return { geocoder: new Geocoder() }
    })().catch(error => {
      // Allow a later location attempt to retry after transient script/API errors.
      mapsGeocoderPromise = undefined
      throw error
    })
  }
  return mapsGeocoderPromise
}

async function fetchPlaceWeather(query) {
  const key = decodeURIComponent(String(query)).trim().toLowerCase()
  const cached = placeCache.get(key)
  if (cached && cached.expiresAt > Date.now()) return cached.promise

  const promise = (async () => {
    const location = await geocode(query)
    const data = await $fetch('https://api.open-meteo.com/v1/forecast', {
      query: {
        latitude: location.latitude,
        longitude: location.longitude,
        timezone: 'auto',
        past_days: 2,
        forecast_days: 8,
        current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m,uv_index',
        hourly: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation_probability,weather_code,wind_speed_10m,uv_index',
        daily: 'weather_code,temperature_2m_max,temperature_2m_min,temperature_2m_mean,precipitation_probability_max,wind_speed_10m_max,uv_index_max',
      },
    })
    location.localtime = data.current.time.replace('T', ' ')
    location.tz_id = data.timezone
    location.lat = location.latitude
    location.lon = location.longitude

    const current = {
      temp_c: data.current.temperature_2m,
      feelslike_c: data.current.apparent_temperature,
      condition: weatherCondition(data.current.weather_code),
      wind_kph: data.current.wind_speed_10m,
      humidity: data.current.relative_humidity_2m,
      uv: data.current.uv_index,
    }
    const hourlyByDate = new Map()
    data.hourly.time.forEach((time, index) => {
      const date = time.slice(0, 10)
      const [hour] = time.slice(11, 16).split(':').map(Number)
      const item = {
        time,
        time_epoch: Math.floor((Date.parse(`${time}:00Z`) - data.utc_offset_seconds * 1000) / 1000),
        temp_c: data.hourly.temperature_2m[index],
        feelslike_c: data.hourly.apparent_temperature[index],
        humidity: data.hourly.relative_humidity_2m[index],
        chance_of_rain: data.hourly.precipitation_probability[index] ?? 0,
        wind_kph: data.hourly.wind_speed_10m[index],
        uv: data.hourly.uv_index[index],
        is_day: hour >= 6 && hour < 18 ? 1 : 0,
        condition: weatherCondition(data.hourly.weather_code[index]),
      }
      if (!hourlyByDate.has(date)) hourlyByDate.set(date, [])
      hourlyByDate.get(date).push(item)
    })
    const forecastday = data.daily.time.map((date, index) => {
      const hours = hourlyByDate.get(date) || []
      return {
        date,
        day: {
          maxtemp_c: data.daily.temperature_2m_max[index],
          mintemp_c: data.daily.temperature_2m_min[index],
          avgtemp_c: data.daily.temperature_2m_mean[index],
          daily_chance_of_rain: data.daily.precipitation_probability_max[index] ?? 0,
          maxwind_kph: data.daily.wind_speed_10m_max[index],
          avghumidity: hours.length ? hours.reduce((sum, item) => sum + (item.humidity || 0), 0) / hours.length : 0,
          uv: data.daily.uv_index_max[index],
          condition: weatherCondition(data.daily.weather_code[index]),
        },
        hour: hours,
      }
    })
    return { location, current, forecast: { forecastday } }
  })()

  placeCache.set(key, { promise, expiresAt: Date.now() + CACHE_TTL })
  try { return await promise } catch (error) { placeCache.delete(key); throw error }
}

export function clearWeatherCache(query) {
  placeCache.delete(decodeURIComponent(String(query)).trim().toLowerCase())
}

export async function current(query) {
  const data = await fetchPlaceWeather(query)
  return { location: data.location, current: data.current }
}

export async function forecast(query) {
  const data = await fetchPlaceWeather(query)
  return { forecast: data.forecast }
}

export async function history(query, date) {
  const data = await fetchPlaceWeather(query)
  return { forecast: { forecastday: data.forecast.forecastday.filter(day => day.date === date) } }
}
