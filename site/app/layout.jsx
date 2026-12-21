import './theme.css'
import localFont from 'next/font/local'

const zalando = localFont({
  src: './fonts/ZalandoSans.ttf',
  weight: '200 900',
  display: 'swap',
  variable: '--zalando'
})
export const metadata = {title:'Recipe Box', robots:'noindex, nofollow', referrer:'no-referrer'}
export default function Layout({children}) {
  return <html lang="en" className={zalando.variable}><body>{children}</body></html>
}
