<template>
    <MenuPanelContainer>
        <!-- 类别显示管理：点击切换显示 / 隐藏 -->
        <template v-if="isManaging">
            <div class="category-manage-header">
                <div class="title">类别显示管理</div>
                <div class="subtitle">点击切换显示 / 隐藏，隐藏的类别不会出现在类别筛选和编辑器中</div>
                <div class="summary">显示 {{ useStatisticStore().categoryVisible.length }} 个 · 隐藏 {{ hiddenCount }} 个</div>
            </div>
            <ul class="menu-category-list">
                <li :class="['menu-category-item', {'category-hidden': isHidden(item.name_en)}]"
                    v-for="item in useStatisticStore().categoryAll" :key="item.name_en"
                    :style="categoryManageItemStyle(item)"
                    @click="toggleCategoryHidden(item)"
                >
                    <div>{{ item.name }}</div>
                    <img v-if="isHidden(item.name_en)" class="hidden-icon" :src="SVG_ICONS.tab_icons.contentHide" alt="已隐藏">
                </li>
            </ul>
            <div class="menu-category-list category-operations-container">
                <div @click="showAllCategories" class="menu-btn">全部显示</div>
                <div @click="isManaging = false" class="menu-btn">完成</div>
            </div>
        </template>

        <template v-else>
            <ul class="menu-category-list">
                <li class="menu-category-item" v-for="(item, index) in useStatisticStore().categoryVisible" :key="index"
                    :style="categoryMenuItemStyle(item)"
                    @click="toggleCategory(item)"
                >
                    <div>{{ item.name }}<span class="count">{{ useStatisticStore().statisticsCategory[item.name_en] }}</span></div>
                </li>
            </ul>

            <div class="menu-category-list category-operations-container">
                <div :class="['menu-category-item', 'menu-category-shared', {active: projectStore.isFilterShared}]"
                     @click="toggleFilterShared">共享日记</div>

            </div>

            <div class="menu-category-list category-operations-container">
                <div @click="selectCategoryAll" class="menu-btn">全选</div>
                <div @click="reverseCategorySelect" class="menu-btn">反选</div>
            </div>

            <div class="category-manage-entry" @click="isManaging = true">
                <img class="icon" :src="SVG_ICONS.tab_icons.category" alt="类别">
                <div class="label">类别显示管理</div>
                <div class="badge" v-if="hiddenCount > 0">已隐藏 {{ hiddenCount }}</div>
                <div class="arrow">›</div>
            </div>
        </template>
    </MenuPanelContainer>
</template>

<script lang="ts" setup>

import {computed, onMounted, ref, watch} from "vue";
import {getDiaryConfigFromLocalStorage, popMessage} from "@/utility.ts";
import {useProjectStore} from "@/pinia/useProjectStore.ts";
import {CategoryEntity} from "@/entity/Category.ts";
import MenuPanelContainer from "@/framework/MenuPanelContainer.vue";
import {useStatisticStore} from "@/pinia/useStatisticStore.ts";
import {useUserConfigStore} from "@/pinia/useUserConfigStore.ts";
import SVG_ICONS from "@/assets/icons/SVG_ICONS.ts";
const projectStore = useProjectStore()
const userConfigStore = useUserConfigStore()

const filterShared = ref(false) // 是否筛选已共享的日记
const isManaging = ref(false)   // 是否处于类别显示管理模式

// 已隐藏类别数量（仅统计仍存在的类别）
const hiddenCount = computed(() => {
    return useStatisticStore().categoryAll.filter(item => isHidden(item.name_en)).length
})

onMounted(()=>{
    filterShared.value = getDiaryConfigFromLocalStorage().isFilterShared
    userConfigStore.fetchConfig().catch(() => {})
})

watch(filterShared, newValue => {
    projectStore.isFilterShared = newValue
})

function toggleFilterShared(){
    projectStore.SET_IS_FILTERED_SHARED(!projectStore.isFilterShared)
}
function toggleCategory(category: CategoryEntity){
    let index = projectStore.filteredCategories.indexOf(category.name_en)
    if ( index > -1) {
        projectStore.filteredCategories.splice(index, 1)
    } else {
        projectStore.filteredCategories.push(category.name_en)
    }
    projectStore.SET_FILTERED_CATEGORIES(projectStore.filteredCategories)
    projectStore.isListNeedBeReload = true
}
// 选中：实心底色；未选中：对应类别色虚线边框
function categoryMenuItemStyle(category: CategoryEntity){
    if (projectStore.filteredCategories.indexOf(category.name_en) > -1){
        return `background-color: ${category.color}; border: 1px solid ${category.color};`
    } else {
        return `border: 1px dashed ${category.color};`
    }
}
function selectCategoryAll() {
    projectStore.SET_FILTERED_CATEGORIES(useStatisticStore().categoryVisible.map(item => item.name_en))
}
function reverseCategorySelect() {
    // 仅在可见类别内反选
    const tempCategories = useStatisticStore().categoryVisible
        .map(item => item.name_en)
        .filter(item => !projectStore.filteredCategories.includes(item))
    projectStore.SET_FILTERED_CATEGORIES(tempCategories)
}

// ---------- 类别显示管理 ----------
function isHidden(nameEn: string): boolean {
    return userConfigStore.hiddenCategories.includes(nameEn)
}
// 管理模式：显示的类别为实心，隐藏的类别为虚线
function categoryManageItemStyle(category: CategoryEntity){
    if (isHidden(category.name_en)) {
        return `border: 1px dashed ${category.color}; color: ${category.color};`
    } else {
        return `background-color: ${category.color}; border: 1px solid ${category.color};`
    }
}
// 切换单个类别的隐藏状态，并同步到用户配置
function toggleCategoryHidden(category: CategoryEntity){
    if (userConfigStore.isSaving) return
    const hidden = userConfigStore.hiddenCategories.filter(item => item !== category.name_en)
    if (!isHidden(category.name_en)) {
        if (useStatisticStore().categoryVisible.length <= 1) {
            popMessage('warning', '至少保留一个显示的类别', null, 2)
            return
        }
        hidden.push(category.name_en)
    }
    saveHiddenCategories(hidden)
}
function showAllCategories(){
    if (userConfigStore.hiddenCategories.length === 0) return
    saveHiddenCategories([])
}
function saveHiddenCategories(hidden: string[]){
    userConfigStore
        .saveConfigJson({hiddenCategories: hidden})
        .then(() => {
            // 已隐藏的类别从当前筛选中移除，保持筛选与可见类别一致
            const nextFiltered = projectStore.filteredCategories.filter(item => !hidden.includes(item))
            if (nextFiltered.length !== projectStore.filteredCategories.length) {
                projectStore.SET_FILTERED_CATEGORIES(nextFiltered)
                projectStore.isListNeedBeReload = true
            }
        })
        .catch(err => {
            popMessage('danger', err instanceof Error ? err.message : '保存类别显示设置失败', null, 2)
        })
}

</script>

<style lang="scss" scoped>
@use "../../../scss/plugin" as *;

@use "sass:color" as color;

.menu-category-item{
    .hidden-icon{
        position: absolute;
        top: 4px;
        right: 4px;
        width: 16px;
        height: 16px;
        opacity: 0.8;
    }
    &.category-hidden{
        opacity: 0.55;
        text-decoration: line-through;
    }
}

// 管理模式标题
.category-manage-header{
    margin-bottom: 20px;
    .title{
        font-size: $fz-title;
        font-weight: bold;
        color: white;
    }
    .subtitle{
        margin-top: 5px;
        font-size: $fz-small;
        line-height: 1.5;
        color: $text-menu-second;
    }
    .summary{
        display: inline-block;
        margin-top: 10px;
        padding: 2px 10px;
        font-size: $fz-small;
        line-height: 20px;
        color: $color-main;
        border: 1px solid color.adjust($color-main, $alpha: -0.6);
        border-radius: 20px;
    }
}

// 进入管理模式的入口行
.category-manage-entry{
    @extend .btn-like;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    border: 1px solid $color-border-menu;
    border-radius: 8px;
    color: white;
    transition: background-color 0.2s, border-color 0.2s;
    .icon{
        flex-shrink: 0;
        width: 24px;
        height: 24px;
    }
    .label{
        flex-grow: 1;
        font-size: $fz-main;
    }
    .badge{
        flex-shrink: 0;
        padding: 0 8px;
        font-size: $fz-small;
        line-height: 20px;
        color: $text-title;
        background-color: $color-main;
        border-radius: 10px;
    }
    .arrow{
        flex-shrink: 0;
        font-size: 22px;
        line-height: 1;
        color: $text-menu-second;
    }
    &:hover{
        border-color: $color-main;
        background-color: color.adjust(white, $alpha: -0.95);
        .arrow{
            color: $color-main;
        }
    }
}

@media (prefers-color-scheme: dark) {
    .category-manage-entry{
        border-color: $dark-menu-border;
    }
}
</style>
