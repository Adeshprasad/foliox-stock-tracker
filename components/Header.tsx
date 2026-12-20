import Link from "next/link";
import Image from "next/image";
import NavItems from "@/components/NavItems";
import UserDropdown from "@/components/UserDropdown";
import {searchStocks} from "@/lib/actions/finnhub.actions";

const Header = async ({ user }: { user: User }) => {
    const initialStocks = await searchStocks();
    return (
        <header className="sticky top-0 header">
            <div className="container header-wrapper">
                <Link href="/">
                    <Image src="/icons/logo.png" alt="FolioX logo" width={135} height={45} priority
                           className="h-[45px] w-auto cursor-pointer"/>
                </Link>
                <nav className="hidden sm:block">

                    <NavItems initialStocks={initialStocks}/>
                </nav>


                <UserDropdown user={user} initialStocks={initialStocks}/>
            </div>
        </header>
    )
}
export default Header;