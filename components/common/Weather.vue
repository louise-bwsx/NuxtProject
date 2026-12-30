<template>
  <main class="mx-auto flex w-full max-w-3xl flex-col gap-3 text-slate-100">
    <header class="flex items-center gap-2">
      <form class="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-lg border border-white/5 bg-slate-800/80 px-3"
        @submit.prevent="searchLocation">
        <svg class="size-5 shrink-0 fill-none stroke-slate-400 stroke-2" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4 4" />
        </svg>
        <input v-model="input" class="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-500"
          placeholder="搜尋城市或地區" aria-label="搜尋城市或地區" />
        <button v-if="input" class="text-xl text-slate-400" type="button" aria-label="清除" @click="input = ''">×</button>
        <button class="text-2xl text-indigo-300" type="button" aria-label="使用目前位置" title="使用目前位置"
          @click="locateMe">◎</button>
      </form>

      <button
        class="grid size-11 shrink-0 place-items-center rounded-md border border-white/10 text-xl text-slate-300 disabled:opacity-50"
        :disabled="loading" aria-label="重新整理天氣" @click="loadWeather(query, true)">↻
      </button>
    </header>

    <div v-if="loading && !weather" class="flex items-center justify-center gap-3 text-sm text-slate-400">
      <span class="size-5 animate-spin rounded-full border-2 border-slate-600 border-t-indigo-300" />正在取得天氣資料…
    </div>

    <div v-else-if="error && !weather"
      class="flex min-h-32 flex-col items-center justify-center rounded-lg border border-white/5 bg-slate-800/70 p-2 text-center">
      <div class="text-4xl text-slate-400">☁</div>
      <h2 class="mt-2 font-semibold">目前無法取得天氣</h2>
      <p class="mt-1 text-sm text-slate-400">{{ error }}</p>
      <button class="mt-4 rounded-md bg-slate-700 px-4 py-2 text-sm" @click="locateMe">
        再試一次
      </button>
    </div>

    <template v-else-if="weather">
      <!-- 目前天氣卡 -->
      <section class="rounded-lg border border-white/5 bg-slate-800/70 p-2 sm:p-5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h1 class="mt-0.5 text-xl font-semibold">{{ weather.location.name }}
              <span v-if="weather.location.country"
                class="text-base font-normal text-slate-400">，{{ weather.location.country }}
              </span>
            </h1>
          </div>
          <span class="shrink-0 rounded-full border border-emerald-300/20 px-2.5 py-1 text-[11px] text-emerald-300">
            <i class="mr-1 inline-block size-1.5 rounded-full bg-emerald-300" />即時
          </span>
        </div>

        <div class="flex min-h-28 items-center gap-2 sm:gap-4">
          <div class="flex min-w-0 shrink-0 items-center">
            <div class="text-[68px] font-light leading-none tracking-[-.09em] sm:text-[76px]">
              {{ selectedDate === todayForecast?.date ? Math.round(weather.current.temp_c) : Math.round(selectedForecast?.day.avgtemp_c ?? weather.current.temp_c) }}
              <span class="align-top text-4xl sm:text-5xl">°</span>
            </div>
            <img class="size-[60px] object-contain sm:size-[76px]"
              :src="iconUrl(selectedDate === todayForecast?.date ? weather.current.condition.icon : selectedForecast?.day.condition.icon)"
              :alt="selectedForecast?.day.condition.text || weather.current.condition.text" />
          </div>

          <div class="ml-auto min-w-0 text-right">
            <strong
              class="block truncate text-sm sm:text-base">{{ selectedDate === todayForecast?.date ? weather.current.condition.text : selectedForecast?.day.condition.text }}</strong>
            <span v-if="selectedDate === todayForecast?.date" class="mt-1 block text-xs text-slate-400">體感
              {{ Math.round(weather.current.feelslike_c) }}°</span>
            <div class="mt-2 flex flex-col items-end gap-1 text-[11px] text-slate-400 sm:text-xs">
              <div class="flex items-center justify-between w-full">
                <span>最高 <b
                    class="ml-1 text-slate-100">{{ Math.round(selectedForecast?.day.maxtemp_c ?? weather.current.temp_c) }}°</b></span>
                <span>最低 <b
                    class="ml-1 text-slate-100">{{ Math.round(selectedForecast?.day.mintemp_c ?? weather.current.temp_c) }}°</b></span>
              </div>
              <span>{{ dayLabel(selectedForecast?.date, weather.forecast.forecastday.findIndex(day => day.date === selectedForecast?.date)) }}均溫
                <b
                  class="ml-1 text-slate-100">{{ Math.round(selectedForecast?.day.avgtemp_c ?? weather.current.temp_c) }}°</b>
              </span>
              <span v-if="selectedDate === todayForecast?.date && yesterday">
                較過去24小時均溫
                <b class="ml-1 font-semibold text-amber-200">
                  {{ temperatureDelta === 0 ? '相同' : `${temperatureDelta > 0 ? '高' : '低'} ${Math.abs(temperatureDelta)}°` }}
                </b>
              </span>
              <span v-else-if="selectedDate === todayForecast?.date"
                class="max-w-40 text-slate-500">{{ historyMessage }}</span>
            </div>
          </div>
        </div>

        <div class="flex items-center justify-between gap-1 border-t border-white/5 pt-3">
          <div class="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <svg class="size-4 shrink-0 fill-none stroke-indigo-300 stroke-[1.8] sm:size-[18px]" viewBox="0 0 24 24"
              aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round"
                d="M4 14.5a4 4 0 0 1 3.8-4A5.5 5.5 0 0 1 18.4 12a3.3 3.3 0 0 1 .1 6.5H7.5A3.5 3.5 0 0 1 4 14.5Z" />
              <path stroke-linecap="round" d="m9 20-1 2m6-2-1 2" />
            </svg>
            <div class="min-w-0">
              <small class="block truncate text-[9px] text-slate-400 sm:text-[10px]">降雨</small>
              <strong class="text-xs sm:text-sm">{{ selectedForecast?.day.daily_chance_of_rain ?? '—' }}%</strong>
            </div>
          </div>
          <div class="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <svg class="size-4 shrink-0 fill-none stroke-indigo-300 stroke-[1.8] sm:size-[18px]" viewBox="0 0 24 24"
              aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round"
                d="M3 8h11a3 3 0 1 0-3-3M2 12h16a3 3 0 1 1-3 3M4 16h7a3 3 0 1 1-3 3" />
            </svg>
            <div class="min-w-0">
              <small class="block truncate text-[9px] text-slate-400 sm:text-[10px]">風速</small>
              <strong
                class="text-xs sm:text-sm">{{ Math.round(selectedDate === todayForecast?.date ? weather.current.wind_kph : selectedForecast?.day.maxwind_kph ?? 0) }}
                <span class="text-[9px] text-slate-400 sm:text-[10px]"> km/h</span>
              </strong>
            </div>
          </div>
          <div class="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <svg class="size-4 shrink-0 fill-none stroke-indigo-300 stroke-[1.8] sm:size-[18px]" viewBox="0 0 24 24"
              aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round"
                d="M12 3.5S5.5 11 5.5 15.5a6.5 6.5 0 0 0 13 0C18.5 11 12 3.5 12 3.5Z" />
              <path stroke-linecap="round" d="M9 16a3 3 0 0 0 3 3" />
            </svg>
            <div class="min-w-0">
              <small class="block truncate text-[9px] text-slate-400 sm:text-[10px]">濕度</small>
              <strong
                class="text-xs sm:text-sm">{{ Math.round(selectedDate === todayForecast?.date ? weather.current.humidity : selectedForecast?.day.avghumidity ?? 0) }}%</strong>
            </div>
          </div>
          <div class="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <svg class="size-4 shrink-0 fill-none stroke-indigo-300 stroke-[1.8] sm:size-[18px]" viewBox="0 0 24 24"
              aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path stroke-linecap="round"
                d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
            </svg>
            <div class="min-w-0">
              <small class="block truncate text-[9px] text-slate-400 sm:text-[10px]">紫外線</small>
              <strong
                class="text-xs sm:text-sm">{{ selectedDate === todayForecast?.date ? weather.current.uv : selectedForecast?.day.uv }}</strong>
            </div>
          </div>
        </div>
        <div ref="hourlyScroller"
          class="mt-3 flex gap-1 overflow-x-auto border-t border-white/5 py-2 [scrollbar-width:thin] [scrollbar-color:#475569_transparent]">
          <article v-for="hour in timelineHours" :key="hour.time_epoch"
            class="flex min-w-[50px] shrink-0 flex-col items-center gap-1 rounded-md p-1"
            :data-current-hour="hour.time_epoch === currentHourEpoch"
            :class="hour.time_epoch === currentHourEpoch ? 'bg-indigo-400/15 ring-1 ring-indigo-300/50' : ''">
            <span
              class="whitespace-nowrap text-[10px]">{{ hour.time_epoch === currentHourEpoch ? '現在' : formatHour(hour.time) }}
            </span>
            <img class="size-9" :src="iconUrl(hourIcon(hour))"
              :alt="hour.time_epoch === currentHourEpoch ? weather.current.condition.text : hour.condition.text" />
            <strong class="text-sm">{{ Math.round(hourTemperature(hour)) }}°</strong>
            <span class="flex w-full items-center justify-center gap-0.5 whitespace-nowrap text-[10px] text-indigo-300">
              <!-- 降雨icon -->
              <svg class="size-4 shrink-0 fill-none stroke-indigo-300 stroke-[1.8] sm:size-[18px]" viewBox="0 0 24 24"
                aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round"
                  d="M4 14.5a4 4 0 0 1 3.8-4A5.5 5.5 0 0 1 18.4 12a3.3 3.3 0 0 1 .1 6.5H7.5A3.5 3.5 0 0 1 4 14.5Z" />
                <path stroke-linecap="round" d="m9 20-1 2m6-2-1 2" />
              </svg>{{ hour.chance_of_rain ?? 0 }}%</span>
          </article>
        </div>

        <div ref="daysScroller"
          class="flex gap-2 overflow-x-auto border-t border-white/5 py-2 [scrollbar-width:thin] [scrollbar-color:#475569_transparent]">
          <button v-for="(day, index) in weather.forecast.forecastday" :key="day.date"
            class="flex min-w-[70px] shrink-0 flex-col items-center gap-1.5 rounded-md border px-2 py-2.5 transition-colors"
            :data-selected-day="selectedDate === day.date"
            :class="selectedDate === day.date ? 'border-indigo-300/60 bg-slate-700/80' : 'border-transparent bg-slate-700/40 hover:bg-slate-700/70'"
            @click="selectedDate = day.date;">
            <span class="text-[11px] text-slate-300">{{ dayLabel(day.date, index) }}</span>
            <img class="size-9" :src="iconUrl(day.day.condition.icon)" :alt="day.day.condition.text" />
            <!-- <span class="max-w-full truncate text-[9px] text-slate-400">{{ day.day.condition.text }}</span> -->
            <span class="flex gap-1.5 text-xs">
              <b>{{ Math.round(day.day.maxtemp_c) }}°</b>
              <i class="text-slate-400 not-italic">{{ Math.round(day.day.mintemp_c) }}°</i>
            </span>
            <span class="flex items-center gap-0.5 whitespace-nowrap text-[10px] text-indigo-300">
              <svg class="size-3.5 shrink-0 fill-none stroke-indigo-300 stroke-[1.8]" viewBox="0 0 24 24"
                aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round"
                  d="M4 14.5a4 4 0 0 1 3.8-4A5.5 5.5 0 0 1 18.4 12a3.3 3.3 0 0 1 .1 6.5H7.5A3.5 3.5 0 0 1 4 14.5Z" />
                <path stroke-linecap="round" d="m9 20-1 2m6-2-1 2" />
              </svg>
              {{ day.day.daily_chance_of_rain ?? 0 }}%
            </span>
          </button>
        </div>
      </section>
      <p v-if="error" class="text-xs text-rose-300">{{ error }}</p>
    </template>

    <footer class="text-center text-[10px] text-slate-500">
      天氣資料：
      <a class="underline underline-offset-2" href="https://open-meteo.com/" target="_blank" rel="noreferrer">
        Open-Meteo
      </a>
      <span class="px-1">·</span>地名資料：Google Maps Platform
    </footer>
  </main>
</template>

<script setup>
import { useToastStore } from '#imports';
import { clearWeatherCache, current, forecast, history } from '~/api/weather'


const toastStore = useToastStore()

const input = ref('')
const query = ref('Taoyuan, Taiwan')
const weather = ref(null)
const yesterday = ref(null)
const loading = ref(false)
const error = ref('')
const historyMessage = ref('過去24小時歷史資料暫時無法取得')
const selectedDate = ref('')
const hourlyScroller = ref(null)
const daysScroller = ref(null)
const hourlyScrollLeft = ref(0)

const todayForecast = computed(() => weather.value?.forecast?.forecastday?.find(day => day.date === weather.value?.location?.localtime?.slice(0, 10)))
const selectedForecast = computed(() => weather.value?.forecast?.forecastday?.find(day => day.date === selectedDate.value) || todayForecast.value)
const temperatureDelta = computed(() => Math.round((todayForecast.value?.day.avgtemp_c ?? weather.value?.current.temp_c ?? 0) - (yesterday.value?.day.avgtemp_c ?? 0)))
const allHours = computed(() => (weather.value?.forecast?.forecastday || []).flatMap(day => day.hour))
const currentHourEpoch = computed(() => {
  const now = Date.now() / 1000
  return allHours.value.reduce((closest, hour) => Math.abs(hour.time_epoch - now) < Math.abs(closest.time_epoch - now) ? hour : closest, allHours.value[0] || { time_epoch: 0 }).time_epoch
})
const timelineHours = computed(() => {
  const now = Date.now() / 1000
  if (selectedDate.value !== todayForecast.value?.date) return selectedForecast.value?.hour || []
  return allHours.value.filter(hour => hour.time_epoch >= now - 6 * 3600 && hour.time_epoch <= now + 24 * 3600)
})

function apiData(response) {
  if (response?.status) throw new Error(response.data?.error?.message || response.message || '天氣服務暫時沒有回應')
  if (response?.error) throw new Error(response.error.message || '查無此地區')
  return response
}

function iconUrl(path) { return path?.startsWith('//') ? `https:${path}` : path }

// 逐時預報的溫度數字 img 會和目前天氣卡不同
function hourTemperature(hour) {
  return hour.time_epoch === currentHourEpoch.value ? weather.value.current.temp_c : hour.temp_c
}
function hourIcon(hour) {
  return hour.time_epoch === currentHourEpoch.value ? weather.value.current.condition.icon : hour.condition.icon
}

async function positionHourlySlider() {
  // 不能取消 await nextTick() querySelector() 當下找不到「現在」那格，函式就直接結束了
  await nextTick()
  const scroller = hourlyScroller.value
  const currentItem = scroller?.querySelector('[data-current-hour="true"]')
  if (!scroller || !currentItem) return

  const itemLeft = currentItem.getBoundingClientRect().left - scroller.getBoundingClientRect().left + scroller.scrollLeft
  const movement = Math.max(0, itemLeft - 30)
  scroller.scrollLeft = movement
  hourlyScrollLeft.value = hourlyScroller.value?.scrollLeft || 0
}

async function positionDaysSlider() {
  await nextTick()
  const scroller = daysScroller.value
  const selectedItem = scroller?.querySelector('[data-selected-day="true"]')
  if (!scroller || !selectedItem) return

  const itemLeft = selectedItem.getBoundingClientRect().left - scroller.getBoundingClientRect().left + scroller.scrollLeft
  scroller.scrollLeft = Math.max(0, itemLeft - 30)
}

function formatHour(value) { return new Date(value.replace(' ', 'T')).toLocaleTimeString('zh-TW', { hour: 'numeric', hour12: true }).replace('時', '點') }

function dayLabel(value, index) {
  const localToday = weather.value?.location?.localtime?.slice(0, 10)
  if (value === localToday) return '今天'
  const tomorrow = new Date(`${localToday}T12:00:00`)
  tomorrow.setDate(tomorrow.getDate() + 1)
  if (value === tomorrow.toISOString().slice(0, 10)) return '明天'
  const yesterdayDate = new Date(`${localToday}T12:00:00`)
  yesterdayDate.setDate(yesterdayDate.getDate() - 1)
  if (value === yesterdayDate.toISOString().slice(0, 10)) return '昨天'
  return new Date(`${value}T12:00:00`).toLocaleDateString('zh-TW', { weekday: 'short' })
}

async function loadWeather(place = query.value, refresh = false) {
  if (!place) return
  if (refresh) clearWeatherCache(place)
  query.value = place
  input.value = ''
  loading.value = true
  error.value = ''
  try {
    const [currentData, forecastData] = await Promise.all([current(encodeURIComponent(place)), forecast(encodeURIComponent(place), 10)])
    const currentResult = apiData(currentData)
    const forecastResult = apiData(forecastData)
    weather.value = { location: currentResult.location, current: currentResult.current, forecast: forecastResult.forecast }
    selectedDate.value = currentResult.location.localtime?.slice(0, 10) || forecastResult.forecast.forecastday?.[0]?.date || ''
    await positionHourlySlider()
    await positionDaysSlider()
    await loadYesterday(currentResult.location.localtime?.split(' ')[0], place)
  } catch (err) {
    error.value = err.message || '請確認網路連線後再試一次'
    toastStore.showToast(`${error.value}`, "error")
    if (!weather.value) weather.value = null
  } finally {
    loading.value = false
  }
}

async function loadYesterday(today, place) {
  yesterday.value = null
  if (!today) return
  const date = new Date(`${today}T12:00:00`)
  date.setDate(date.getDate() - 1)
  const dateString = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  try {
    const result = apiData(await history(encodeURIComponent(place), dateString))
    yesterday.value = result.forecast?.forecastday?.[0] || null
    if (!yesterday.value) historyMessage.value = 'Open-Meteo 沒有回傳前一天資料'
  } catch (err) {
    historyMessage.value = err.message || '過去24小時歷史資料暫時無法取得'
  }
}

function searchLocation() { if (input.value.trim()) loadWeather(input.value.trim()) }

function locateMe() {
  if (!navigator.geolocation) {
    loading.value = false
    error.value = '此裝置不支援定位，請允許位置權限後再試一次'
    return
  }
  loading.value = true
  error.value = ''
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => loadWeather(`${coords.latitude},${coords.longitude}`),
    (positionError) => {
      loading.value = false
      error.value = positionError.code === 1
        ? '未允許位置權限，請在裝置設定中允許定位後再試一次'
        : '目前無法取得天氣，請檢查位置服務後再試一次'
    },
    { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 },
  )
}

onMounted(() => {
  if (navigator.geolocation) locateMe()
  else loadWeather(query.value)
})
</script>
