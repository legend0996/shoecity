import Link from 'next/link';
export function Header() {
  return <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/90 backdrop-blur"><div className="container-shell flex h-20 items-center justify-between"><Link href="/" className="flex items-center gap-3"><img src="/logo.svg" alt="Shoes City logo" className="h-12 w-12 rounded-2xl" /><div><div className="text-xl font-black">Shoes City</div><div className="text-xs text-stone-500">Affordable shoes nationwide</div></div></Link><nav className="hidden gap-6 md:flex"><Link href="/shop">Shop</Link><Link href="/login">Login</Link><Link href="/admin">Admin</Link></nav></div></header>
}
