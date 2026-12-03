<template>
    <div ref="hostRef" class="bill-calendar-layout">
        <aside class="bill-calendar-side">
            <div class="bill-calendar-side-label">内容</div>
            <button
                type="button"
                v-for="item in scopes"
                :key="item.id"
                :class="['year-selector-item', 'scope-item', {checked: scope === item.id}]"
                @click="scope = item.id"
            >
                {{ item.label }}
            </button>
            <div class="bill-calendar-side-divider"/>
            <div class="bill-calendar-side-label">年份</div>
            <button
                type="button"
                v-for="year in availableYears"
                :key="year"
                :class="['year-selector-item', {checked: selectedYear === year}]"
                @click="selectYear(year)"
            >
                {{ year }}
            </button>
            <div class="bill-calendar-legend">
                <span>多</span>
                <i v-for="step in 5" :key="step" :style="{background: legendColor((6 - step) / 5)}"/>
                <span>少</span>
            </div>
            <div
                class="bill-calendar-side-sum number"
                :class="yearSumClass"
                v-if="yearTotal !== 0"
            >{{ yearTotalLabel }}</div>
        </aside>
        <div class="bill-calendar-main">
            <Loading v-if="isLoading" :loading="isLoading"/>
            <div v-else class="bill-calendar-body">
                <div class="bill-calendar-grid">
                    <section v-for="month in months" :key="month.month" class="bill-calendar-month">
                        <header>
                            <span>{{ month.name }}</span>
                            <span
                                class="number month-total"
                                :class="amountClass(month.total)"
                                v-if="month.total !== 0"
                            >{{ amountText(month.total) }}</span>
                        </header>
                        <div class="weekdays">
                            <span v-for="label in weekLabels" :key="label">{{ label }}</span>
                        </div>
                        <div class="days">
                            <button
                                v-for="(cell, index) in month.cells"
                                :key="month.month + '-' + index"
                                type="button"
                                data-bill-day-trigger
                                :class="[
                                    'day',
                                    {
                                        pad: !cell,
                                        active: cell && selectedKey === cell.key,
                                        quiet: cell && !cell.diary,
                                        inkLight: cell && cell.diary && selectedKey !== cell.key && cell.level >= 0.42,
                                    },
                                ]"
                                :style="dayStyle(cell)"
                                :disabled="!cell || !cell.diary"
                                :title="cell && cell.value ? String(cell.value.toFixed(0)) : undefined"
                                @click="event => cell && openDayPopup(cell, event)"
                            >
                                <template v-if="cell">
                                    <span class="num">{{ cell.day }}</span>
                                    <span v-if="cell.value" class="spend">{{ amountText(cell.value) }}</span>
                                </template>
                            </button>
                        </div>
                    </section>
                </div>
            </div>
        </div>
        <BillDayPopup
            v-if="popupDay"
            :day="popupDay"
            :edge="popupEdge"
            open-mode="edit"
            @close="closePopup"
        />
    </div>
</template>

<script lang="ts" setup>
import billApi from "@/api/billApi.ts"
import Loading from "@/components/Loading.vue"
import {popMessage} from "@/utility.ts"
import {EntityBillDay, EntityBillMonth, MonthNameMap} from "@/view/Bill/Bill.ts"
import BillDayPopup from "@/view/Bill/BillDayPopup.vue"
import {computed, onMounted, ref} from "vue"

type CalendarScope = 'expense' | 'income' | 'combined'

interface DayCell {
    key: string
    day: number
    value: number
    level: number
    diary?: EntityBillDay
}

const weekLabels = ['一', '二', '三', '四', '五', '六', '日']
const scopes: Array<{id: CalendarScope, label: string}> = [
    {id: 'expense', label: '只支出'},
    {id: 'income', label: '只收入'},
    {id: 'combined', label: '合并'},
]

const hostRef = ref<HTMLElement | null>(null)
const isLoading = ref(false)
const selectedYear = ref(new Date().getFullYear())
const scope = ref<CalendarScope>('expense')
const billYearData = ref<EntityBillMonth[]>([])
const selectedKey = ref('')
const popupDay = ref<EntityBillDay | null>(null)
const popupEdge = ref<'leading' | 'trailing'>('trailing')

const availableYears = computed(() => {
    const yearNow = new Date().getFullYear()
    return Array.from({length: yearNow - 2022 + 1}, (_, index) => yearNow - index)
})

const dayMap = computed(() => {
    const map = new Map<string, EntityBillDay>()
    for (const month of billYearData.value) {
        for (const day of month.days) {
            const key = dayKey(day.date)
            if (key) map.set(key, day)
        }
    }
    return map
})

const maxMagnitude = computed(() => {
    let max = 0
    dayMap.value.forEach(day => {
        max = Math.max(max, Math.abs(valueOf(day)))
    })
    return max || 1
})

const yearTotal = computed(() => {
    let sum = 0
    dayMap.value.forEach(day => {
        sum += valueOf(day)
    })
    return sum
})

const yearTotalLabel = computed(() => {
    switch (scope.value) {
        case 'expense':
            return Math.abs(yearTotal.value).toFixed(0)
        case 'income':
            return yearTotal.value > 0 ? `+${yearTotal.value.toFixed(0)}` : yearTotal.value.toFixed(0)
        case 'combined':
            return yearTotal.value > 0
                ? `+${yearTotal.value.toFixed(0)}`
                : yearTotal.value.toFixed(0)
    }
})

const yearSumClass = computed(() => amountClass(yearTotal.value))

const months = computed(() => {
    return Array.from({length: 12}, (_, index) => {
        const month = index + 1
        const monthKey = String(month).padStart(2, '0')
        const first = new Date(selectedYear.value, index, 1)
        const lead = (first.getDay() + 6) % 7
        const count = new Date(selectedYear.value, month, 0).getDate()
        const cells: Array<DayCell | null> = Array.from({length: lead}, () => null)
        let total = 0
        for (let day = 1; day <= count; day++) {
            const key = `${selectedYear.value}-${monthKey}-${String(day).padStart(2, '0')}`
            const diary = dayMap.value.get(key)
            const value = diary ? valueOf(diary) : 0
            total += value
            cells.push({
                key,
                day,
                value,
                level: diary ? Math.sqrt(Math.abs(value) / maxMagnitude.value) : 0,
                diary,
            })
        }
        while (cells.length < 42) {
            cells.push(null)
        }
        return {
            month: monthKey,
            name: MonthNameMap.get(monthKey) || monthKey,
            total,
            cells,
        }
    })
})

onMounted(() => {
    loadYear()
})

function selectYear(year: number) {
    selectedYear.value = year
    selectedKey.value = ''
    popupDay.value = null
    loadYear()
}

function loadYear() {
    isLoading.value = true
    billApi
        .sorted({years: String(selectedYear.value), keyword: ''})
        .then(res => {
            billYearData.value = res.data || []
        })
        .catch(err => popMessage('warning', err.message))
        .finally(() => {
            isLoading.value = false
        })
}

function openDayPopup(cell: DayCell, event: MouseEvent) {
    if (!cell.diary) return
    const hostWidth = hostRef.value?.clientWidth || window.innerWidth
    const hostLeft = hostRef.value?.getBoundingClientRect().left || 0
    const midX = event.clientX - hostLeft
    popupEdge.value = midX < hostWidth * 0.5 ? 'trailing' : 'leading'
    selectedKey.value = cell.key
    popupDay.value = cell.diary
}

function closePopup() {
    popupDay.value = null
    selectedKey.value = ''
}

function valueOf(day: EntityBillDay) {
    switch (scope.value) {
        case 'expense':
            return Math.abs(Math.min(day.sumOutput || 0, 0))
        case 'income':
            return Math.max(day.sumIncome || 0, 0)
        case 'combined':
            return (day.sumIncome || 0) + (day.sumOutput || 0)
    }
}

function heatTint(value: number) {
    switch (scope.value) {
        case 'expense':
            return '1, 138, 102'
        case 'income':
            return '122, 104, 0'
        case 'combined':
            return value >= 0 ? '122, 104, 0' : '1, 138, 102'
    }
}

function heatColor(level: number, value = -1) {
    const alpha = 0.08 + Math.min(Math.max(level, 0), 1) * 0.82
    return `rgba(${heatTint(value)}, ${alpha})`
}

function legendColor(level: number) {
    return heatColor(level, scope.value === 'income' ? 1 : -1)
}

function dayStyle(cell: DayCell | null) {
    if (!cell || !cell.diary) return undefined
    if (selectedKey.value === cell.key) {
        return {background: '#FFCC00', color: '#1a1a1a'}
    }
    return {background: heatColor(cell.level, cell.value)}
}

function amountClass(value: number) {
    switch (scope.value) {
        case 'expense':
            return 'text-expense'
        case 'income':
            return 'text-income'
        case 'combined':
            return value >= 0 ? 'text-income' : 'text-expense'
    }
}

function amountText(value: number) {
    switch (scope.value) {
        case 'expense':
            return compactAmount(Math.abs(value))
        case 'income':
            return value > 0 ? `+${compactAmount(value)}` : compactAmount(value)
        case 'combined':
            if (Math.abs(value) < 0.5) return '0'
            return `${value > 0 ? '+' : ''}${compactAmount(Math.abs(value))}`
    }
}

function compactAmount(value: number) {
    const amount = Math.abs(value)
    if (amount >= 10000) {
        return `${(amount / 10000).toFixed(1).replace(/\.0$/, '')}万`
    }
    return String(Math.round(amount))
}

function dayKey(raw: string) {
    const date = parseDiaryDate(raw)
    if (!date) return ''
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${date.getFullYear()}-${month}-${day}`
}

function parseDiaryDate(raw: string) {
    if (!raw) return null
    const text = String(raw).trim()
    const normalized = text.includes('T') ? text : text.replace(' ', 'T')
    const parsed = new Date(normalized)
    if (!Number.isNaN(parsed.getTime())) return parsed
    const matched = text.match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (!matched) return null
    return new Date(Number(matched[1]), Number(matched[2]) - 1, Number(matched[3]))
}
</script>

<style lang="scss">
@use "bill" as *;
</style>
