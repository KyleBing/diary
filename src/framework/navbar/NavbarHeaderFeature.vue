<template>
    <!-- 手机日期筛选：仅有筛选值时显示文字块 -->
    <div
        v-if="feature === 'dateFilter' && isMobile"
        v-show="dateFilterYear && dateFilterMonth && isListRoute"
        class="date-filter-mobile"
        @click="emit('action', feature)"
    >
        <span class="date-filter-year">{{ dateFilterYear }}</span>
        <span class="date-filter-month">
            <span class="month-num">{{ dateFilterMonth }}</span>
            <span class="month-unit">月</span>
        </span>
    </div>

    <!-- PC 日期筛选：有区间时显示文字 -->
    <div
        v-else-if="feature === 'dateFilter' && !isMobile"
        v-show="dateFilterRangeLabel"
        class="btn-text-group"
    >
        <div class="btn-text" @click="emit('action', feature)">{{ dateFilterRangeLabel }}</div>
    </div>

    <!-- 类别点阵：主要给手机列表用 -->
    <div
        v-else-if="feature === 'categoryDots'"
        v-show="isMobile ? (route.name === 'List') : true"
        @click="emit('action', feature)"
    >
        <MenuCategoryIndicator v-if="isMobile"/>
        <img
            v-else
            class="nav-feature-img"
            :src="SVG_ICONS.tab_icons.category"
            alt="类别"
            title="类别"
        >
    </div>

    <div v-else @click="emit('action', feature)">
        <TabIcon
            v-if="dynamicTabIcon"
            :icon="dynamicTabIcon as any"
            :title="meta.title"
        />
        <img
            v-else
            class="nav-feature-img"
            :src="iconSrc"
            :alt="meta.title"
            :title="meta.title"
        >
    </div>
</template>

<script lang="ts" setup>
import {computed} from "vue"
import {useRoute} from "vue-router"
import TabIcon from "@/components/TabIcon.vue"
import MenuCategoryIndicator from "@/view/Menu/MenuCategorySelector/MenuCategoryIndicator.vue"
import SVG_ICONS from "@/assets/icons/SVG_ICONS"
import {useProjectStore} from "@/pinia/useProjectStore"
import {EnumListStyle} from "@/listStyle"
import {WEB_HEADER_FEATURE_META, WebHeaderFeature} from "@/entity/WebHeaderLayout"

const props = defineProps<{
    feature: WebHeaderFeature
    side: 'left' | 'right'
}>()

const emit = defineEmits<{
    action: [feature: WebHeaderFeature]
}>()

const projectStore = useProjectStore()
const route = useRoute()
const isMobile = computed(() => projectStore.isInMobileMode)
const isListRoute = computed(() => route.name === 'List' || route.name === 'WaterfallList')
const meta = computed(() => WEB_HEADER_FEATURE_META[props.feature])

const dateFilterStart = computed(() => (projectStore.dateFilterTimeStart || '').trim().slice(0, 7))
const dateFilterEnd = computed(() => (projectStore.dateFilterTimeEnd || '').trim().slice(0, 7))
const dateFilterYear = computed(() => {
    const value = dateFilterStart.value
    return value.length >= 4 ? value.slice(0, 4) : ''
})
const dateFilterMonth = computed(() => {
    const value = dateFilterStart.value
    if (value.length < 7) return ''
    const month = Number(value.slice(5, 7))
    return Number.isFinite(month) && month > 0 ? String(month) : ''
})
const dateFilterRangeLabel = computed(() => {
    if (!dateFilterStart.value || !dateFilterEnd.value) return ''
    if (dateFilterStart.value === dateFilterEnd.value) return dateFilterStart.value
    return `${dateFilterStart.value} ~ ${dateFilterEnd.value}`
})

const dynamicTabIcon = computed(() => {
    switch (props.feature) {
        case 'hideContent':
            return projectStore.isHideContent ? '内容隐藏' : '内容显示'
        case 'listStyle':
            return projectStore.listStyle === EnumListStyle.list ? '列表简洁' : '列表详情'
        case 'calendar':
            return String(route.path).includes('calendar') ? '日历-选中' : '日历'
        case 'todo':
            return projectStore.filteredCategories.length === 1 && projectStore.filteredCategories[0] === 'todo'
                ? '待办-显示'
                : '待办'
        default:
            return meta.value.tabIcon || ''
    }
})

const iconSrc = computed(() => {
    const key = meta.value.iconKey
    return (SVG_ICONS.tab_icons as Record<string, string>)[key] || SVG_ICONS.tab_icons.others
})
</script>

<style scoped lang="scss">
.nav-feature-img {
  width: 40px;
  height: 40px;
  padding: 5px;
  box-sizing: border-box;
  cursor: pointer;
  opacity: 0.92;

  &:hover {
    opacity: 1;
  }
}
</style>
