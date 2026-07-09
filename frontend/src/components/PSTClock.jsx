import { useState, useEffect } from 'react'
import { FaClock } from 'react-icons/fa'

/**
 * Real-time clock component displaying California/San Francisco time (PST/PDT)
 * Updates every second
 */
function PSTClock({ showDate = true, showTimezone = true, className = '' }) {
  const [currentTime, setCurrentTime] = useState(new Date())
  
  useEffect(() => {
    // Update every second
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)
    
    return () => clearInterval(timer)
  }, [])
  
  // Format time in Pacific timezone (California/San Francisco)
  const timeOptions = {
    timeZone: 'America/Los_Angeles',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }
  
  const dateOptions = {
    timeZone: 'America/Los_Angeles',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }
  
  const timeString = currentTime.toLocaleTimeString('en-US', timeOptions)
  const dateString = currentTime.toLocaleDateString('en-US', dateOptions)
  
  // Determine if currently PST or PDT
  const tzAbbr = currentTime.toLocaleTimeString('en-US', {
    timeZone: 'America/Los_Angeles',
    timeZoneName: 'short',
  }).split(' ').pop()
  
  return (
    <div className={`clock-display ${className}`}>
      <FaClock className="text-zen-teal flex-shrink-0" />
      <div className="flex flex-col xs:flex-row xs:items-center xs:gap-2">
        {showDate && (
          <>
            <span className="hidden sm:inline">{dateString}</span>
            <span className="sm:hidden">{currentTime.toLocaleDateString('en-US', { 
              timeZone: 'America/Los_Angeles',
              month: 'short', 
              day: 'numeric' 
            })}</span>
            <span className="hidden xs:inline text-zen-navy/40">|</span>
          </>
        )}
        <span className="font-mono tabular-nums">{timeString}</span>
        {showTimezone && (
          <span className="text-zen-navy/60 text-xs">({tzAbbr})</span>
        )}
      </div>
    </div>
  )
}

/**
 * Compact version for navbar
 */
export function PSTClockCompact({ className = '' }) {
  const [currentTime, setCurrentTime] = useState(new Date())
  
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)
    return () => clearInterval(timer)
  }, [])
  
  const timeString = currentTime.toLocaleTimeString('en-US', {
    timeZone: 'America/Los_Angeles',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
  
  return (
    <span className={`inline-flex items-center gap-1 text-xs text-zen-navy/60 ${className}`}>
      <FaClock className="text-zen-teal" size={10} />
      <span className="font-mono tabular-nums">{timeString}</span>
      <span className="hidden sm:inline">PT</span>
    </span>
  )
}

/**
 * Full display for footer/contact pages
 */
export function PSTClockFull({ className = '' }) {
  const [currentTime, setCurrentTime] = useState(new Date())
  
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)
    return () => clearInterval(timer)
  }, [])
  
  const timeOptions = {
    timeZone: 'America/Los_Angeles',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }
  
  const dateOptions = {
    timeZone: 'America/Los_Angeles',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }
  
  const tzAbbr = currentTime.toLocaleTimeString('en-US', {
    timeZone: 'America/Los_Angeles',
    timeZoneName: 'short',
  }).split(' ').pop()
  
  return (
    <div className={`bg-zen-sage/10 rounded-xl p-4 ${className}`}>
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-full gradient-teal flex items-center justify-center">
          <FaClock className="text-white" />
        </div>
        <div>
          <p className="text-sm text-zen-navy/60">California Time ({tzAbbr})</p>
          <p className="text-xl sm:text-2xl font-bold text-zen-navy font-mono tabular-nums">
            {currentTime.toLocaleTimeString('en-US', timeOptions)}
          </p>
        </div>
      </div>
      <p className="text-sm text-zen-navy/70 pl-13">
        {currentTime.toLocaleDateString('en-US', dateOptions)}
      </p>
    </div>
  )
}

export default PSTClock









