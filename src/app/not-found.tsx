import Link from "next/link";
import { Frame } from "@/components/tally/frame";

export default function NotFound() {
  return (
    <Frame active="">
      <div className="py-14">
        <p className="figure text-[88px] text-ink-3">404</p>
        <h1 className="mt-4 max-w-[24ch] font-display text-[32px] leading-[1.06] font-head tracking-head text-balance text-ink sm:text-[44px]">Nothing is counted here</h1>
        <p className="mt-3 max-w-[52ch] text-[15px] leading-normal text-ink-2">This address is not a page of the site. It may be mistyped, or it names a filter the data does not have.</p>
        <Link href="/" className="night press mt-6 inline-block rounded-full px-5 py-2.5 text-sm font-medium">
          Back to the overview
        </Link>
      </div>
    </Frame>
  );
}
