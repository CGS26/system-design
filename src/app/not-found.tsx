import Link from "next/link";
export default function NotFound() {
  return <main id="main" className="wrap py-28"><h1 className="text-5xl">That page isn’t here</h1><p className="mt-4 text-lg text-mute">The link may be old. Press ⌘K to search, or start from the course.</p><Link href="/learn" className="btn btn-main mt-7">Go to the lessons</Link></main>;
}
