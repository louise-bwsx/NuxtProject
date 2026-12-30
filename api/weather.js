const conditionMap = {
  0: ['晴朗', 'day/113'], 1: ['大致晴朗', 'day/113'], 2: ['局部多雲', 'day/116'], 3: ['陰天', 'day/122'],
  45: ['有霧', 'day/143'], 48: ['霧凇', 'day/248'], 51: ['毛毛雨', 'day/263'], 53: ['毛毛雨', 'day/266'],
  55: ['強烈毛毛雨', 'day/281'], 56: ['凍雨', 'day/185'], 57: ['強烈凍雨', 'day/185'], 61: ['小雨', 'day/296'],
  63: ['中雨', 'day/302'], 65: ['大雨', 'day/308'], 66: ['凍雨', 'day/185'], 67: ['強烈凍雨', 'day/185'],
  71: ['小雪', 'day/326'], 73: ['中雪', 'day/332'], 75: ['大雪', 'day/338'], 77: ['雪粒', 'day/350'],
  80: ['陣雨', 'day/353'], 81: ['中度陣雨', 'day/356'], 82: ['強烈陣雨', 'day/359'], 85: ['陣雪', 'day/368'],
  86: ['強烈陣雪', 'day/371'], 95: ['雷雨', 'day/200'], 96: ['雷雨伴隨冰雹', 'day/392'], 99: ['強烈雷雨伴隨冰雹', 'day/395'],
}

const placeWeatherCache = new Map()
const PLACE_CACHE_TTL = 5 * 60 * 1000

function placeKey(query) { return decodeURIComponent(String(query)).trim().toLowerCase() }

export function clearWeatherCache(query) {
  placeWeatherCache.delete(placeKey(query))
}

function condition(code) {
  const [text, icon] = conditionMap[code] || ['多雲', 'day/119']
  return { text, icon: `//cdn.weatherapi.com/weather/64x64/${icon}.png` }
}

async function resolvePlace(query) {
  query = decodeURIComponent(String(query))
  const coordinates = String(query).match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/)
  if (coordinates) {
    const [lat, lon] = coordinates.slice(1).map(Number)
    let name = `${lat.toFixed(3)}, ${lon.toFixed(3)}`
    let country = ''
    let region = ''
    try {
      const place = await $fetch('https://nominatim.openstreetmap.org/reverse', { query: { lat, lon, format: 'jsonv2', zoom: 10, 'accept-language': 'zh-TW' } })
      const address = place.address || {}
      name = address.city || address.town || address.village || address.suburb || address.county || name
      region = address.state || address.province || ''
      country = address.country || ''
    } catch {
      // Keep coordinates as a useful fallback when reverse geocoding is unavailable.
    }
    return { name, region, country, latitude: lat, longitude: lon }
  }
  const response = await $fetch('https://geocoding-api.open-meteo.com/v1/search', { query: { name: query, count: 1, language: 'zh', format: 'json' } })
  const place = response.results?.[0]
  if (!place) throw new Error('找不到這個地區，請換個名稱再試')
  return { name: place.name, region: place.admin1 || '', country: place.country || '', latitude: place.latitude, longitude: place.longitude }
}

async function fetchPlaceWeather(query) {
  const key = placeKey(query)
  const cached = placeWeatherCache.get(key)
  if (cached && cached.expiresAt > Date.now()) return cached.promise

  const promise = (async () => {
    const place = await resolvePlace(query)
    const data = await $fetch('https://api.open-meteo.com/v1/forecast', {
      query: {
        latitude: place.latitude,
        longitude: place.longitude,
        timezone: 'auto',
        past_days: 2,
        forecast_days: 8,
        current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,uv_index',
        hourly: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation_probability,weather_code,wind_speed_10m,uv_index',
        daily: 'weather_code,temperature_2m_max,temperature_2m_min,temperature_2m_mean,precipitation_probability_max,wind_speed_10m_max,uv_index_max',
      },
    })
    place.localtime = data.current.time.replace('T', ' ').slice(0, 16)
    place.tz_id = data.timezone
    place.lat = place.latitude
    place.lon = place.longitude
    return { place, data }
  })()
  placeWeatherCache.set(key, { promise, expiresAt: Date.now() + PLACE_CACHE_TTL })
  try {
    return await promise
  } catch (error) {
    placeWeatherCache.delete(key)
    throw error
  }
}

function toWeatherApiCurrent(data) {
  const conditionInfo = condition(data.current.weather_code)
  return {
    temp_c: data.current.temperature_2m,
    feelslike_c: data.current.apparent_temperature,
    condition: conditionInfo,
    wind_kph: data.current.wind_speed_10m,
    humidity: data.current.relative_humidity_2m,
    uv: data.current.uv_index,
    last_updated: data.current.time.replace('T', ' '),
  }
}

function toForecastDays(data) {
  const hourlyByDate = new Map()
  data.hourly.time.forEach((time, index) => {
    const date = time.slice(0, 10)
    const [hours, minutes] = time.slice(11, 16).split(':').map(Number)
    const epoch = Date.parse(`${time}:00Z`) - (data.utc_offset_seconds || 0) * 1000
    const item = {
      time,
      time_epoch: Math.floor(epoch / 1000),
      temp_c: data.hourly.temperature_2m[index],
      feelslike_c: data.hourly.apparent_temperature[index],
      humidity: data.hourly.relative_humidity_2m[index],
      chance_of_rain: data.hourly.precipitation_probability[index] ?? 0,
      wind_kph: data.hourly.wind_speed_10m[index],
      uv: data.hourly.uv_index[index],
      is_day: hours >= 6 && hours < 18 ? 1 : 0,
      condition: condition(data.hourly.weather_code[index]),
    }
    if (!hourlyByDate.has(date)) hourlyByDate.set(date, [])
    hourlyByDate.get(date).push(item)
  })
  return data.daily.time.map((date, index) => ({
    date,
    day: {
      maxtemp_c: data.daily.temperature_2m_max[index],
      mintemp_c: data.daily.temperature_2m_min[index],
      avgtemp_c: data.daily.temperature_2m_mean[index],
      daily_chance_of_rain: data.daily.precipitation_probability_max[index] ?? 0,
      maxwind_kph: data.daily.wind_speed_10m_max[index],
      avghumidity: (hourlyByDate.get(date) || []).reduce((sum, hour) => sum + (hour.humidity || 0), 0) / Math.max(1, (hourlyByDate.get(date) || []).length),
      uv: data.daily.uv_index_max[index],
      condition: condition(data.daily.weather_code[index]),
    },
    hour: hourlyByDate.get(date) || [],
  }))
}

export const current = async (query) => {
  const { place, data } = await fetchPlaceWeather(query)
  return { location: place, current: toWeatherApiCurrent(data) }
}

export const forecast = async (query) => {
  const { data } = await fetchPlaceWeather(query)
  return { forecast: { forecastday: toForecastDays(data) } }
}

export const history = async (query, date) => {
  const { data } = await fetchPlaceWeather(query)
  return { forecast: { forecastday: toForecastDays(data).filter(day => day.date === date) } }
}
