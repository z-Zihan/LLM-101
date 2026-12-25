import DefaultTheme from 'vitepress/theme-without-fonts'
import Layout from './Layout.vue'
import { installNavigation } from './navigation.js'
import './base.css'
import './reader.css'

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ router }) {
    if (!import.meta.env.SSR) installNavigation(router)
  }
}
