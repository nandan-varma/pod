import { ListCheck, ListPlus } from "lucide-react"
import type { MouseEvent } from "react"
import { usePlayer } from "@/components/player/player-context"
import { Button } from "@/components/ui/button"
import type { EpisodeSummary } from "@/lib/types"
import { cn } from "@/lib/utils"

interface QueueButtonProps {
  episode: EpisodeSummary
  className?: string
  showLabel?: boolean
  compactLabel?: { idle: string; active: string }
}

export function QueueButton({
  episode,
  className,
  showLabel = false,
  compactLabel,
}: QueueButtonProps) {
  const { queue, addToQueue, removeFromQueue } = usePlayer()
  const inQueue = queue.some((item) => item.id === episode.id)

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (inQueue) removeFromQueue(episode.id)
    else addToQueue(episode)
  }

  const withText = showLabel || Boolean(compactLabel)
  const text = inQueue
    ? (compactLabel?.active ?? "In Up Next")
    : (compactLabel?.idle ?? "Add to Up Next")

  return (
    <Button
      type="button"
      variant="ghost"
      size={withText ? "sm" : "icon"}
      onClick={handleClick}
      aria-label={
        inQueue ? `Remove ${episode.title} from Up Next` : `Add ${episode.title} to Up Next`
      }
      aria-pressed={inQueue}
      className={cn("rounded-full text-muted-foreground hover:text-foreground", className)}
    >
      {inQueue ? <ListCheck className="size-4 text-brand" /> : <ListPlus className="size-4" />}
      {withText && <span>{text}</span>}
    </Button>
  )
}
