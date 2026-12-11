<template>
    <div
        :class="[
            'icon-btn',
            {
                wide: props.icon === 'LOGO',
                'wide-copy': props.icon === '复制' || props.icon === '复制全部' || props.icon === '复制未完成'
                    || props.icon === '黑色-复制' || props.icon === '黑色-复制全部' || props.icon === '黑色-复制未完成'
                    || props.icon === '待办-全部' || props.icon === '待办-未完成'
                    || props.icon === '黑色-待办-全部' || props.icon === '黑色-待办-未完成',
                'wide-delete-done': props.icon === '删除已完成' || props.icon === '黑色-删除已完成',
            },
            {small: props.size === 'small'},
            {black: props.icon && props.icon.indexOf('黑色') > -1}
        ]"
        :title="tooltip"
    >
        <img :alt="tooltip"
             :title="tooltip"
             :src="iconMap.get(props.icon)">
    </div>
</template>

<script lang="ts" setup>
import ICONS from "../assets/icons/SVG_ICONS.ts";
import {computed} from "vue";

const props = withDefaults(defineProps<{
    icon: 'LOGO'
        | '保存'
        | '确定'
        | '确定-已保存'
        | '确定-已变化'
        | '添加'
        | '关闭'
        | '返回'
        | '删除'
        | '编辑'
        | '菜单'
        | '恢复'
        | '搜索'
        | '分享'
        | '账单'
        | '类别'
        | '账单简单'
        | '其它'
        | '银行卡'
        | '密码'
        | '剧本'
        | '黑色-剧本'
        | '文件'
        | '待办'
        | '待办-显示'
        | '待办-全部'
        | '待办-未完成'
        | '内容隐藏'
        | '内容显示'
        | '日历'
        | '日历-选中'
        | '列表简洁'
        | '列表详情'
        | '列表瀑布'
        | '数据源'
        | '黑色-添加'
        | '黑色-确定'
        | '黑色-关闭'
        | '黑色-返回'
        | '黑色-删除'
        | '黑色-编辑'
        | '黑色-菜单'
        | '黑色-恢复'
        | '黑色-搜索'
        | '黑色-分享'
        | '黑色-账单'
        | '黑色-账单简单'
        | '黑色-其它'
        | '黑色-银行卡'
        | '黑色-文件'
        | '黑色-待办'
        | '黑色-待办-显示'
        | '黑色-待办-全部'
        | '黑色-待办-未完成'
        | '黑色-内容隐藏'
        | '黑色-内容显示'
        | '黑色-日历'
        | '黑色-列表简洁'
        | '黑色-列表详情'
        | '黑色-列表瀑布'
        | '黑色-数据源'
        | '黑色-日历-选中'
        | '复制'
        | '复制全部'
        | '复制未完成'
        | '黑色-复制'
        | '黑色-复制全部'
        | '黑色-复制未完成'
        | '删除已完成'
        | '黑色-删除已完成'
        | '待办-编辑'
        | '待办-删除'
        | '待办-排序'
        | '待办-复制'
        | '黑色-待办-编辑'
        | '黑色-待办-删除'
        | '黑色-待办-排序'
        | '黑色-待办-复制'
        | '待办-确定'
        | '黑色-待办-确定',
    size?: '' | 'small',
    // 悬停提示，优先于 icon 名称
    title?: string
}>(), {
    size: '',
    title: ''
})

// 悬停显示功能名称
const tooltip = computed(() => props.title || props.icon)

const iconMap = computed(() => {
    let iconMap = new Map()
    iconMap.set('LOGO', ICONS.logo_icons.logo)
    iconMap.set('保存', ICONS.tab_icons.done)
    iconMap.set('确定', ICONS.tab_icons.done)
    iconMap.set('确定-已保存', ICONS.tab_icons.doneSaved)
    iconMap.set('确定-已变化', ICONS.tab_icons.doneChanged)
    iconMap.set('添加', ICONS.tab_icons.add)
    iconMap.set('关闭', ICONS.tab_icons.close)
    iconMap.set('返回', ICONS.tab_icons.back)
    iconMap.set('删除', ICONS.tab_icons.delete)
    iconMap.set('编辑', ICONS.tab_icons.edit)
    iconMap.set('菜单', ICONS.tab_icons.menu)
    iconMap.set('恢复', ICONS.tab_icons.recover)
    iconMap.set('搜索', ICONS.tab_icons.search)
    iconMap.set('分享', ICONS.tab_icons.share)
    iconMap.set('账单', ICONS.tab_icons.bill)
    iconMap.set('账单简单', ICONS.tab_icons.billSimple)
    iconMap.set('其它', ICONS.tab_icons.others)
    iconMap.set('银行卡', ICONS.tab_icons.card)
    iconMap.set('密码', ICONS.tab_icons.key)
    iconMap.set('剧本', ICONS.tab_icons.script)
    iconMap.set('黑色-剧本', ICONS.tab_icons_black.script)
    iconMap.set('文件', ICONS.tab_icons.folder)
    iconMap.set('待办', ICONS.tab_icons.todo)
    iconMap.set('待办-显示', ICONS.tab_icons.todoActive)
    iconMap.set('待办-全部', ICONS.tab_icons.todoAll)
    iconMap.set('待办-未完成', ICONS.tab_icons.todoUnfinished)
    iconMap.set('内容隐藏', ICONS.tab_icons.contentHide)
    iconMap.set('内容显示', ICONS.tab_icons.contentShow)
    iconMap.set('日历', ICONS.tab_icons.calendar)
    iconMap.set('日历-选中', ICONS.tab_icons.calendar_active)
    iconMap.set('列表简洁', ICONS.tab_icons.listSimple)
    iconMap.set('列表详情', ICONS.tab_icons.listDetail)
    iconMap.set('列表瀑布', ICONS.tab_icons.listWaterfall)
    iconMap.set('数据源', ICONS.tab_icons.dataSource)
    iconMap.set('类别', ICONS.tab_icons.category)
    iconMap.set('复制', ICONS.tab_icons.copy)
    iconMap.set('复制全部', ICONS.tab_icons.copyAll)
    iconMap.set('复制未完成', ICONS.tab_icons.copyUnfinished)
    iconMap.set('删除已完成', ICONS.tab_icons.todoDeleteDone)
    iconMap.set('待办-编辑', ICONS.todo_icons.edit)
    iconMap.set('待办-删除', ICONS.todo_icons.delete)
    iconMap.set('待办-排序', ICONS.todo_icons.sort)
    iconMap.set('待办-复制', ICONS.todo_icons.copy)
    iconMap.set('待办-确定', ICONS.todo_icons.confirm)

    iconMap.set('黑色-添加', ICONS.tab_icons_black.add)
    iconMap.set('黑色-确定', ICONS.tab_icons_black.done)
    iconMap.set('黑色-关闭', ICONS.tab_icons_black.close)
    iconMap.set('黑色-返回', ICONS.tab_icons_black.back)
    iconMap.set('黑色-删除', ICONS.tab_icons_black.delete)
    iconMap.set('黑色-编辑', ICONS.tab_icons_black.edit)
    iconMap.set('黑色-菜单', ICONS.tab_icons_black.menu)
    iconMap.set('黑色-恢复', ICONS.tab_icons_black.recover)
    iconMap.set('黑色-搜索', ICONS.tab_icons_black.search)
    iconMap.set('黑色-分享', ICONS.tab_icons_black.share)
    iconMap.set('黑色-账单', ICONS.tab_icons_black.bill)
    iconMap.set('黑色-账单简单', ICONS.tab_icons_black.billSimple)
    iconMap.set('黑色-其它', ICONS.tab_icons_black.others)
    iconMap.set('黑色-银行卡', ICONS.tab_icons_black.card)
    iconMap.set('黑色-文件', ICONS.tab_icons_black.folder)
    iconMap.set('黑色-待办', ICONS.tab_icons_black.todo)
    iconMap.set('黑色-待办-显示', ICONS.tab_icons_black.todoActive)
    iconMap.set('黑色-待办-全部', ICONS.tab_icons_black.todoAll)
    iconMap.set('黑色-待办-未完成', ICONS.tab_icons_black.todoUnfinished)
    iconMap.set('黑色-内容隐藏', ICONS.tab_icons_black.contentHide)
    iconMap.set('黑色-内容显示', ICONS.tab_icons_black.contentShow)
    iconMap.set('黑色-日历', ICONS.tab_icons_black.calendar)
    iconMap.set('黑色-列表简洁', ICONS.tab_icons_black.listSimple)
    iconMap.set('黑色-列表详情', ICONS.tab_icons_black.listDetail)
    iconMap.set('黑色-列表瀑布', ICONS.tab_icons_black.listWaterfall)
    iconMap.set('黑色-数据源', ICONS.tab_icons_black.dataSource)
    iconMap.set('黑色-日历-选中', ICONS.tab_icons_black.calendar_active)
    iconMap.set('黑色-类别', ICONS.tab_icons_black.category)
    iconMap.set('黑色-复制', ICONS.tab_icons_black.copy)
    iconMap.set('黑色-复制全部', ICONS.tab_icons_black.copyAll)
    iconMap.set('黑色-复制未完成', ICONS.tab_icons_black.copyUnfinished)
    iconMap.set('黑色-删除已完成', ICONS.tab_icons_black.todoDeleteDone)
    iconMap.set('黑色-待办-编辑', ICONS.todo_icons_black.edit)
    iconMap.set('黑色-待办-删除', ICONS.todo_icons_black.delete)
    iconMap.set('黑色-待办-排序', ICONS.todo_icons_black.sort)
    iconMap.set('黑色-待办-复制', ICONS.todo_icons_black.copy)
    iconMap.set('黑色-待办-确定', ICONS.todo_icons_black.confirm)
    return iconMap
})
</script>

<style lang="scss" scoped>
@use "sass:color" as color;
@use "sass:math";
@use "../scss/plugin" as *;
$icon-padding-pc: 5px;
$icon-padding-mobile: 3px;

.icon-btn{
    height: $height-navbar;
    width: $height-navbar;
    padding: $icon-padding-pc;
    @extend .btn-like;
    border-radius: 50px;
    img{
        transition: all 0.2s;
        width: $height-navbar - $icon-padding-pc * 2;
        height: $height-navbar - $icon-padding-pc * 2;
        display: block;
        background-color: transparent;
    }
    &.wide{
        width: $height-navbar + 5;
        img{
            width: $height-navbar - $icon-padding-pc * 2 + 5;
        }
    }
    &.wide-copy.small{
        width: math.div(($height-navbar - 10) * 50, 45);
        img {
            width: math.div(($height-navbar - 10 - $icon-padding-mobile * 2) * 50, 45);
            height: $height-navbar - 10 - $icon-padding-mobile * 2;
        }
    }
    &.wide-delete-done.small{
        width: math.div(($height-navbar - 10) * 72, 45);
        img {
            width: math.div(($height-navbar - 10 - $icon-padding-mobile * 2) * 72, 45);
            height: $height-navbar - 10 - $icon-padding-mobile * 2;
        }
    }
    &:hover{
        img{
            border-radius: 10px;
            background-color: color.adjust($bg-menu, $lightness: 0%);
        }
    }
    &:active{
        img{
            border-radius: 50px;
            transition: all 0s;
            background-color: color.adjust($bg-menu, $lightness: 5%);
        }
    }

    &.small{
        height: $height-navbar - 10;
        width: $height-navbar - 10;
        padding: $icon-padding-mobile;
        img {
            transition: all 0.2s;
            width: $height-navbar - 10 - $icon-padding-mobile * 2;
            height: $height-navbar - 10 - $icon-padding-mobile * 2;
        }
    }

    &.black{
        // 浅色底上用浅灰背景，悬停才有可见反馈
        &:hover{
            img{
                background-color: $bg-light;
            }
        }
        &:active{
            img{
                background-color: $bg-light-td;
            }
        }
    }
}

@media (max-width: $grid-separate-width-sm) {
    .icon-btn{}
    img{
        width: $height-navbar - $icon-padding-mobile * 2;
        height: $height-navbar - $icon-padding-mobile * 2;
    }
}

@media (prefers-color-scheme: dark) {
    .icon-btn{
        &:hover{
            img{
                // 暗黑模式下提升悬停底色对比度，避免反馈不明显
                background-color: color.adjust($dark-bg, $lightness: 8%);
            }
        }
        &:active{
            img{
                // active 再提高一档亮度，形成清晰按压层级
                background-color: color.adjust($dark-bg, $lightness: 14%);
            }
        }
        &.black{
            &:hover{
                img{
                    // 黑色图标在暗黑底同样需要更强 hover 反馈
                    background-color: color.adjust($dark-bg, $lightness: 12%);
                }
            }
            &:active{
                img{
                    background-color: color.adjust($dark-bg, $lightness: 18%);
                }
            }
        }
    }
}


</style>
