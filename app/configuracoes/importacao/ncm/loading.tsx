import { Spinner } from "@/components/ui/spinner"

export default function Loading() {
  return (
    <div className="container mx-auto p-6 flex items-center justify-center min-h-[400px]">
      <Spinner className="h-8 w-8" />
    </div>
  )
}
