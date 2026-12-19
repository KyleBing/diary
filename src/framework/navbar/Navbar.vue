<template>
    <div class="navbar-container">
        <!-- NAVBAR -->
        <nav class="navbar" id="navbar">
            <!-- 左部分 -->
            <div class="nav-part-left" ref="navPartLeftRef">
                <div @click="menuShow"
                     v-if="
                         (!projectStore.isInMobileMode && !projectStore.isMenuShowed)
                         || projectStore.isInMobileMode
                         && (route.name === 'List' || route.name === 'WaterfallList')
                         && !projectStore.isMenuShowed
                    ">
                    <TabIcon v-if="projectStore.isInMobileMode" icon="菜单"/>
                    <TabIcon v-else icon="LOGO"/>
                </div>
                <div @click="menuClose" v-if="projectStore.isMenuShowed">
                    <TabIcon icon="关闭"/>
                </div>
                <div @click="commitBack"
                     v-if="projectStore.isInMobileMode && route.name !== 'List' && route.name !== 'WaterfallList' ">
                    <TabIcon icon="返回"/>
                </div>
                <!-- 移动端编辑页：返回按钮右侧显示当前日记标题，过长省略 -->
                <div v-if="projectStore.isInMobileMode && isEditingRoute && editingDiaryTitle"
                     class="nav-edit-title"
                     :title="editingDiaryTitle">
                    {{ editingDiaryTitle }}
                </div>

                <div v-show="(!projectStore.isMenuShowed && !projectStore.isInMobileMode) ||
                            (!projectStore.isMenuShowed && projectStore.isInMobileMode
                            && (route.name === 'List' || route.name === 'WaterfallList'))"
                     @click="toggleSearchbar">
                    <TabIcon icon="搜索"/>
                </div>

                <template v-if="!projectStore.isMenuShowed && showConfigurableHeader">
                    <template v-for="feature in headerLeftFeatures" :key="`left-${feature}`">
                        <NavbarHeaderFeature
                            :feature="feature"
                            side="left"
                            @action="onHeaderFeature"
                        />
                    </template>
                </template>

                <!-- 类别筛选：空间不足、会与右侧操作按钮重叠时隐藏（PC 固定） -->
                <div
                    v-if="shouldMountCategorySelector"
                    ref="categoryFilterWrapRef"
                    :class="['navbar-category-filter-wrap', 'ml-5', { 'is-collapsed': !canShowCategoryFilter }]"
                >
                    <NavbarCategorySelector/>
                </div>

            </div>


            <!-- 右部分 -->
            <div class="nav-part-right" ref="navPartRightRef">
                
                <!-- MacbookPro 屏幕宽度 1512 -->
                <Clock class="pr-6" v-if="!projectStore.isInMobileMode && projectStore.insets.windowsWidth > 1550"/>

                <template v-if="!projectStore.isMenuShowed && showConfigurableHeader">
                    <template v-for="feature in headerRightFeatures" :key="`right-${feature}`">
                        <NavbarHeaderFeature
                            :feature="feature"
                            side="right"
                            @action="onHeaderFeature"
                        />
                    </template>
                </template>

                <!--详情按钮-->
                <div class="nav-btn-wrapper" v-if="showDetailActions && projectStore.currentDiary">
                    <div
                        v-if="projectStore.currentDiary && projectStore.currentDiary.is_public === 1"
                        class="clipboard-trigger"
                        :data-clipboard="shareUrl">
                        <TabIcon icon="分享"/>
                    </div>
                    <div @click="toastShow"> <TabIcon icon="删除"/> </div>
                    <div @click="editDiary"> <TabIcon icon="编辑"/> </div>
                </div>

                <!--编辑按钮-->
                <div class="nav-btn-wrapper" v-if="showEditorActions">
                    <div @click="diaryRecover" v-if="showDiaryRecover">
                        <TabIcon icon="恢复"/>
                    </div>
                    <div v-if="projectStore.isSavingDiary">
                        <Loading :height="50" :loading="true"/>
                    </div>
                    <div @click="diarySave" v-else>
                        <TabIcon v-if="isNewDiary" icon="确定"/>
                        <TabIcon v-else-if="projectStore.isDiaryEditorContentHasChanged" icon="确定-已变化"/>
                        <TabIcon v-else icon="确定-已保存"/>
                    </div>
                </div>

                <div v-if="(projectStore.isInMobileMode && route.name !== 'Detail' && !projectStore.isMenuShowed)
                            || !projectStore.isInMobileMode"
                    @click="addNewDiary"
                >
                    <TabIcon icon="添加"/>
                </div>
            </div>


            <!-- 中间部分 -->
            <!--LOGO（编辑页标题已在左侧展示，此处不再显示）-->
            <div class="brand"
                 v-if="projectStore.isInMobileMode && 
                    route.name !== 'Edit' && route.name !== 'EditNew' && route.name !== 'Detail' " 
                 @click="toggleListStyle">
                <a v-if="projectStore.listStyle === EnumListStyle.list">
                    <img :src="SVG_ICONS.logo_icons.logo" icon="日记">
                </a>
                <a v-else>
                    <img :src="SVG_ICONS.logo_icons.logo_content" icon="日记">
                </a>
            </div>


            <!-- MENU -->
            <NavMenu ref="navMenuRef"/>

        </nav>

        <!--TOAST-->
        <div id="toast" v-show="isToastShowed" class="fadeIn animated-fast">
            <div class="toast"
                 :style="projectStore.isInMobileMode? '': `left: ${toastPosition.x - 100}px; top: ${toastPosition.y + 100}px;`"
            >
                <div class="toast-header">确定删除吗</div>
                <div class="toast-body"></div>
                <div class="toast-footer">
                    <div class="btn-cancel" @click="toastHide">取消</div>
                    <div class="btn-confirm" @click="diaryDelete">确定</div>
                </div>
            </div>
            <div class="mask"></div>
        </div>
    </div>

</template>

<script lang="ts" setup>
// COMPONENTS
import TabIcon from "@/components/TabIcon.vue"
import Loading from "@/components/Loading.vue";
import diaryApi from "@/api/diaryApi.ts";
import NavMenu from "@/view/Menu/NavMenu.vue";
import SVG_ICONS from "@/assets/icons/SVG_ICONS.ts";
import Clock from "./Clock.vue";
import NavbarCategorySelector from "@/framework/navbar/NavbarCategorySelector.vue";
import NavbarHeaderFeature from "@/framework/navbar/NavbarHeaderFeature.vue";

import ClipboardJS from "clipboard"

import {popMessage} from "@/utility.ts";
import {useProjectStore} from "@/pinia/useProjectStore.ts";
const projectStore = useProjectStore()
import {computed, nextTick, onMounted, onUnmounted, ref, watch} from "vue";
import {useRoute, useRouter} from "vue-router";
import {EnumListStyle} from "@/listStyle.ts";
import {useStatisticStore} from "@/pinia/useStatisticStore.ts";
import {useUserConfigStore} from "@/pinia/useUserConfigStore.ts";
import {WebHeaderFeature} from "@/entity/WebHeaderLayout";

const route = useRoute()
const router = useRouter()
const navMenuRef = ref<InstanceType<typeof NavMenu>>()
const navPartLeftRef = ref<HTMLElement>()
const navPartRightRef = ref<HTMLElement>()
const categoryFilterWrapRef = ref<HTMLElement>()
const canShowCategoryFilter = ref(true)
const CATEGORY_FIT_BUFFER = 8 // 边界回差，避免临界宽度来回闪烁
let categoryFitRaf = 0
let navbarResizeObserver: ResizeObserver | null = null

const statisticStore = useStatisticStore()
const userConfigStore = useUserConfigStore()
const shouldMountCategorySelector = computed(() =>
    !projectStore.isInMobileMode && !projectStore.isMenuShowed
)

/** 手机仅列表页展示可配置按钮；PC 对齐原顶栏（编辑/详情页也保留） */
const showConfigurableHeader = computed(() => {
    if (projectStore.isInMobileMode) {
        return route.name === 'List' || route.name === 'WaterfallList'
    }
    return true
})

const activeHeaderLayout = computed(() =>
    projectStore.isInMobileMode
        ? userConfigStore.webHeaderLayouts.mobile
        : userConfigStore.webHeaderLayouts.pc
)
const headerLeftFeatures = computed(() => activeHeaderLayout.value.left)
const headerRightFeatures = computed(() => activeHeaderLayout.value.right)

function measureOtherLeftWidth(leftEl: HTMLElement, categoryWrap: HTMLElement) {
    let otherWidth = 0
    for (const child of Array.from(leftEl.children)) {
        if (child === categoryWrap) continue
        otherWidth += (child as HTMLElement).offsetWidth
    }
    return otherWidth
}

function measureCategoryOccupiedWidth(categoryWrap: HTMLElement) {
    const style = getComputedStyle(categoryWrap)
    return categoryWrap.offsetWidth
        + (parseFloat(style.marginLeft) || 0)
        + (parseFloat(style.marginRight) || 0)
}

function updateCategoryFilterVisibility() {
    if (categoryFitRaf) cancelAnimationFrame(categoryFitRaf)
    categoryFitRaf = requestAnimationFrame(() => {
        const leftEl = navPartLeftRef.value
        const categoryWrap = categoryFilterWrapRef.value
        if (!leftEl || !categoryWrap || !shouldMountCategorySelector.value) {
            canShowCategoryFilter.value = false
            return
        }

        const categoryWidth = measureCategoryOccupiedWidth(categoryWrap)
        const otherWidth = measureOtherLeftWidth(leftEl, categoryWrap)
        const available = leftEl.clientWidth

        if (canShowCategoryFilter.value) {
            // 已显示：左侧内容溢出时说明与右侧操作区挤在一起，隐藏
            if (leftEl.scrollWidth > leftEl.clientWidth + 1 || otherWidth + categoryWidth > available + 1) {
                canShowCategoryFilter.value = false
            }
        } else {
            // 已隐藏（absolute 测量）：有足够空间再重新显示
            if (otherWidth + categoryWidth + CATEGORY_FIT_BUFFER <= available) {
                canShowCategoryFilter.value = true
            }
        }
    })
}

function bindCategoryFitObserver() {
    navbarResizeObserver?.disconnect()
    navbarResizeObserver = new ResizeObserver(() => updateCategoryFilterVisibility())
    if (navPartLeftRef.value) navbarResizeObserver.observe(navPartLeftRef.value)
    if (navPartRightRef.value) navbarResizeObserver.observe(navPartRightRef.value)
    if (categoryFilterWrapRef.value) navbarResizeObserver.observe(categoryFilterWrapRef.value)
}

/** 编辑页路由：用于 navbar 展示当前日记标题 */
const EDIT_ROUTE_NAMES = ['Edit', 'EditNew', 'CalendarEdit', 'CalendarEditNew'] as const
const isCalendarCreating = computed(() =>
    (route.name === 'Calendar' || route.name === 'CalendarEditNew') && route.query.new === '1'
)
const isEditingRoute = computed(() =>
    EDIT_ROUTE_NAMES.includes(route.name as typeof EDIT_ROUTE_NAMES[number]) || isCalendarCreating.value
)
const showEditorActions = computed(() => isEditingRoute.value)
const showDetailActions = computed(() => route.name === 'Detail' || route.name === 'CalendarDetail')
const isNewDiary = ref(true) // 是否为新日记
watch(route, newValue => {
    isNewDiary.value = !(newValue.params.id)
})
/** 仅编辑已有日记且内容有改动时显示恢复；新建没有可还原的原文 */
const showDiaryRecover = computed(() =>
    !isNewDiary.value && projectStore.isDiaryEditorContentHasChanged
)
/** 单行展示用：合并换行/空白，供省略号截断 */
const editingDiaryTitle = computed(() =>
    projectStore.editingDiaryTitle.replace(/\s+/g, ' ').trim()
)


// 新建日记
function addNewDiary() {
    // 新建日记时，如果存在缓存日记内容，清除它
    if (projectStore.cacheDiary) {
        projectStore.cacheDiary = undefined
        projectStore.cacheDiaryOrigin = undefined
    }
    if (route.path.includes('calendar')) {
        router.push({
            name: 'Calendar',
            query: {new: '1'}
        })
    } else {
        router.push({
            name: 'EditNew'
        })
    }
}

// 编辑日记
function editDiary() {
    // 新建日记时，如果存在缓存日记内容，清除它
    if (projectStore.cacheDiary){
        projectStore.cacheDiary = undefined
        projectStore.cacheDiaryOrigin = undefined
    }
    if (route.name === 'CalendarDetail' || String(route.path).includes('calendar')) {
        router.push({
            name: 'CalendarEdit',
            params: {id: projectStore.currentDiary.id},
        })
        return
    }
    router.push(`/edit/${projectStore.currentDiary.id}`)
}

/**
 * Clipboard
 */
const clipboard= ref<ClipboardJS>()
let location = window.location

onUnmounted(()=>{
    clipboard.value?.destroy()
    if (categoryFitRaf) cancelAnimationFrame(categoryFitRaf)
    navbarResizeObserver?.disconnect()
    navbarResizeObserver = null
})


onMounted(()=> {
    location = window.location

    isNewDiary.value = !(route.params.id)

    // 绑定剪贴板操作方法
    clipboard.value = new ClipboardJS('.clipboard-trigger', {
        text: trigger => {
            return trigger.getAttribute('data-clipboard')
        },
    })
    clipboard.value.on('success', ()=>{  // 还可以添加监听事件，如：复制成功后提示
        popMessage('success', '分享链接 已复制到 剪贴板', ()=>{}, 2)
    })

    nextTick(() => {
        bindCategoryFitObserver()
        updateCategoryFilterVisibility()
    })
})

watch(shouldMountCategorySelector, (mounted) => {
    if (mounted) canShowCategoryFilter.value = true
})

watch(
    [
        shouldMountCategorySelector,
        () => projectStore.insets.windowsWidth,
        () => projectStore.dateFilterTimeStart,
        () => projectStore.dateFilterTimeEnd,
        () => projectStore.navbarCategoryShowStyle,
        () => statisticStore.categoryVisible.length,
        () => userConfigStore.webHeaderLayouts,
        showDetailActions,
        showEditorActions,
        () => projectStore.isDiaryEditorContentHasChanged,
        showDiaryRecover,
        () => projectStore.currentDiary?.is_public,
        route,
    ],
    async () => {
        await nextTick()
        bindCategoryFitObserver()
        updateCategoryFilterVisibility()
    }
)

/**
 * TOAST Show | Hide
 */
const isToastShowed = ref(false)
const toastPosition = ref({x:0,y:0})
function toastHide() {
    isToastShowed .value= false
}
function toastShow(event: PointerEvent) {
    toastPosition.value = {x: event.clientX, y: event.clientY}
    isToastShowed.value = true
}


const shareUrl = computed(() => {
    return `${location.origin}/diary/#/share/${projectStore.currentDiary.id}`
})

function commitBack(){
    switch (route.name){
        case 'Edit':
        case 'Detail':
            router.push({name: 'List'});
            break
        default:
            router.push({name: 'List'})
    }
}
function clearDateFilter(){
    projectStore.SET_DATE_FILTER_STRING('')
    projectStore.isListNeedBeReload = true
}

function calendarTaped(){
    if (route.name === 'Calendar'){
        goToPage('List')
    } else {
        goToPage('Calendar')
    }
}


// 跳转到独立页面
function goToPage(pageName: string){
    router.push({name: pageName})
}

function onHeaderFeature(feature: WebHeaderFeature) {
    switch (feature) {
        case 'dateFilter':
            clearDateFilter()
            break
        case 'hideContent':
            toggleHideContent()
            break
        case 'listStyle':
            toggleListStyle()
            break
        case 'calendar':
            calendarTaped()
            break
        case 'bill':
            goToPage('Bill')
            break
        case 'bank':
            goToPage('BankCard')
            break
        case 'siteData':
            goToPage('SiteData')
            break
        case 'todo':
            toggleTodoList()
            break
        case 'categoryDots':
            showMenuCategorySelector()
            break
        case 'statistics':
            goToPage('Statistics')
            break
        case 'year':
            projectStore.isMenuShowed = true
            nextTick(() => navMenuRef.value?.menuListClicked('year'))
            break
        case 'password':
            goToPage('PasswordVault')
            break
        case 'system':
            goToPage('SystemConfig')
            break
        case 'about':
            projectStore.isMenuShowed = true
            nextTick(() => navMenuRef.value?.menuListClicked('about'))
            break
    }
}

// 菜单操作
function menuShow() {
    projectStore.isMenuShowed = true
}
function menuClose() {
    projectStore.isMenuShowed = false
}

function toggleListStyle() {
    switch (projectStore.listStyle) {
        case EnumListStyle.list:
            if (route.name === 'List' || route.name === 'Detail' || route.name === 'Edit' || route.name === 'EditNew') {
                projectStore.listStyle = EnumListStyle.detail  // 点击时切换到下一个展示类别
                router.push({
                    name: 'List'
                })
            } else {
                // 如果不是列表显示，进入列表显示
                // 比如 日历显示时 点击进入列表模式
                projectStore.listStyle = EnumListStyle.list
                router.push({
                    name: 'List'
                })
            }
            break;
        case EnumListStyle.detail:
            projectStore.listStyle = EnumListStyle.list
            router.push({
                name: 'List'
            })
            break;
    }
}

// SEARCH BAR
function toggleSearchbar() {
    projectStore.isShowSearchBar = !projectStore.isShowSearchBar
}

function toggleTodoList(){
    let nextCategories: string[] = []
    if (projectStore.filteredCategories.length === 1 && projectStore.filteredCategories[0] === 'todo'){
        nextCategories = []
    } else {
        nextCategories = ['todo']
    }
    projectStore.isFilterShared = false
    projectStore.SET_FILTERED_CATEGORIES(nextCategories)
    projectStore.isListNeedBeReload = true
}

// HIDE CONTENT
function toggleHideContent() {
    projectStore.isHideContent = !projectStore.isHideContent
}
function diarySave() {
    projectStore.isDiaryNeedToBeSaved = true
}
function diaryRecover() {
    projectStore.isDiaryNeedToBeRecovered = true
}

/* DELETE */
function diaryDelete() {
    let requestData = {
        diaryId: projectStore.currentDiary.id,
    }
    diaryApi
        .delete(requestData)
        .then(res => {
            toastHide()
            popMessage('success', res.message, () => {
                if (projectStore.isInMobileMode){
                    router.back()
                } else {
                    projectStore.listOperation = {type: 'delete', diary: null, id: projectStore.currentDiary.id}
                }
            }, 0.5)
        })
}

function showMenuCategorySelector(){
    projectStore.isMenuShowed = true
    nextTick(() => {
        navMenuRef.value?.menuListClicked('category')
    })
}

</script>

<style lang="scss" scoped>
@use "navbar" as *;

.navbar-category-filter-wrap {
    display: flex;
    align-items: center;
    flex-shrink: 0;

    // 移出文档流以测量自身宽度，避免与显示/隐藏互相打架
    &.is-collapsed {
        position: absolute;
        visibility: hidden;
        pointer-events: none;
    }
}
</style>
