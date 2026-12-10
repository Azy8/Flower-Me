import { Loading } from "@/components/Loading";

// Per-page Suspense boundary: shown instantly while Next.js loads the next admin page's code.
export default function AdminLoading() {
  return <Loading />;
}
