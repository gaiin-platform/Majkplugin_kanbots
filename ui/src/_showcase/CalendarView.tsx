/**
 * CalendarView - Calendar with events and scheduling
 *
 * @showcase This component is in _showcase/ for reference.
 * @requires (no additional dependencies - uses HeroUI only)
 * @usage Copy to components/, import in App.tsx
 *
 * Features:
 * - Month, week, and day view modes
 * - Event display with color coding by type
 * - Date selection with event details panel
 * - Event creation popover
 */
import React, { useState, useMemo } from 'react';
import {
  Card,
  CardBody,
  Button,
  Chip,
  Tooltip,
  ScrollShadow,
  Avatar,
  Popover,
  PopoverTrigger,
  PopoverContent
} from '@heroui/react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock,
  MapPin,
  Users,
  MoreHorizontal,
  Video,
  Phone,
  FileText,
  Briefcase,
  Coffee,
  Cake,
  Star,
  Flag
} from 'lucide-react';

interface CalendarEvent {
  id: string;
  title: string;
  startTime: Date;
  endTime: Date;
  type: 'meeting' | 'task' | 'reminder' | 'holiday' | 'birthday' | 'deadline';
  color: string;
  location?: string;
  attendees?: { name: string; avatar?: string }[];
  description?: string;
  isAllDay?: boolean;
}

const generateEventsForMonth = (year: number, month: number): CalendarEvent[] => {
  const events: CalendarEvent[] = [
    {
      id: '1',
      title: 'Team Standup',
      startTime: new Date(year, month, 15, 9, 0),
      endTime: new Date(year, month, 15, 9, 30),
      type: 'meeting',
      color: 'bg-blue-500',
      location: 'Zoom',
      attendees: [{ name: 'Alice' }, { name: 'Bob' }, { name: 'Carol' }]
    },
    {
      id: '2',
      title: 'Sprint Planning',
      startTime: new Date(year, month, 15, 10, 0),
      endTime: new Date(year, month, 15, 12, 0),
      type: 'meeting',
      color: 'bg-purple-500',
      location: 'Conference Room A',
      attendees: [{ name: 'Team Lead' }, { name: 'Dev Team' }]
    },
    {
      id: '3',
      title: 'Client Call',
      startTime: new Date(year, month, 15, 14, 0),
      endTime: new Date(year, month, 15, 15, 0),
      type: 'meeting',
      color: 'bg-green-500',
      location: 'Virtual',
      attendees: [{ name: 'Client Rep' }]
    },
    {
      id: '4',
      title: 'Code Review Deadline',
      startTime: new Date(year, month, 18, 17, 0),
      endTime: new Date(year, month, 18, 17, 0),
      type: 'deadline',
      color: 'bg-red-500',
      description: 'PR #423 review must be completed'
    },
    {
      id: '5',
      title: 'Product Launch',
      startTime: new Date(year, month, 20, 0, 0),
      endTime: new Date(year, month, 20, 23, 59),
      type: 'task',
      color: 'bg-orange-500',
      isAllDay: true
    },
    {
      id: '6',
      title: "Sarah's Birthday",
      startTime: new Date(year, month, 22, 0, 0),
      endTime: new Date(year, month, 22, 23, 59),
      type: 'birthday',
      color: 'bg-pink-500',
      isAllDay: true
    },
    {
      id: '7',
      title: 'Design Review',
      startTime: new Date(year, month, 17, 11, 0),
      endTime: new Date(year, month, 17, 12, 0),
      type: 'meeting',
      color: 'bg-indigo-500',
      location: 'Design Lab'
    },
    {
      id: '8',
      title: 'One-on-One',
      startTime: new Date(year, month, 19, 15, 0),
      endTime: new Date(year, month, 19, 15, 30),
      type: 'meeting',
      color: 'bg-teal-500',
      attendees: [{ name: 'Manager' }]
    },
    {
      id: '9',
      title: 'Quarterly Review',
      startTime: new Date(year, month, 25, 9, 0),
      endTime: new Date(year, month, 25, 11, 0),
      type: 'meeting',
      color: 'bg-amber-500',
      location: 'Board Room',
      attendees: [{ name: 'Leadership' }]
    },
    {
      id: '10',
      title: 'Team Lunch',
      startTime: new Date(year, month, 21, 12, 0),
      endTime: new Date(year, month, 21, 13, 0),
      type: 'reminder',
      color: 'bg-cyan-500',
      location: 'Cafe Downtown'
    }
  ];
  return events;
};

const getTypeIcon = (type: CalendarEvent['type']) => {
  switch (type) {
    case 'meeting': return <Video className="w-3 h-3" />;
    case 'task': return <Briefcase className="w-3 h-3" />;
    case 'reminder': return <Clock className="w-3 h-3" />;
    case 'holiday': return <Star className="w-3 h-3" />;
    case 'birthday': return <Cake className="w-3 h-3" />;
    case 'deadline': return <Flag className="w-3 h-3" />;
  }
};

const formatTime = (date: Date) => {
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
};

interface CalendarViewProps {
  onEventSelect?: (event: CalendarEvent) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({ onEventSelect }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(new Date());
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day'>('month');

  const events = useMemo(() => {
    return generateEventsForMonth(currentDate.getFullYear(), currentDate.getMonth());
  }, [currentDate]);

  const calendarDays = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startPadding = firstDay.getDay();
    const totalDays = lastDay.getDate();

    const days: (Date | null)[] = [];

    for (let i = 0; i < startPadding; i++) {
      const prevDate = new Date(year, month, -startPadding + i + 1);
      days.push(prevDate);
    }

    for (let i = 1; i <= totalDays; i++) {
      days.push(new Date(year, month, i));
    }

    const remaining = 42 - days.length;
    for (let i = 1; i <= remaining; i++) {
      days.push(new Date(year, month + 1, i));
    }

    return days;
  }, [currentDate]);

  const getEventsForDate = (date: Date) => {
    return events.filter(event =>
      event.startTime.toDateString() === date.toDateString()
    );
  };

  const selectedDateEvents = selectedDate ? getEventsForDate(selectedDate) : [];

  const goToPrevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const goToNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const goToToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDate(today);
  };

  const isToday = (date: Date) => {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  const isCurrentMonth = (date: Date) => {
    return date.getMonth() === currentDate.getMonth();
  };

  const isSelected = (date: Date) => {
    return selectedDate?.toDateString() === date.toDateString();
  };

  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const hours = Array.from({ length: 12 }, (_, i) => i + 8);

  return (
    <>
      <Card className="shadow-md border border-default-200">
        <CardBody className="p-0">
          <div className="px-4 py-3 border-b border-default-200 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Calendar className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold text-default-900">Calendar</h3>
                <p className="text-xs text-default-500">
                  {events.length} events this month
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex bg-default-100 rounded-lg p-0.5">
                {(['month', 'week', 'day'] as const).map(mode => (
                  <Button
                    key={mode}
                    size="sm"
                    variant={viewMode === mode ? 'solid' : 'light'}
                    color={viewMode === mode ? 'primary' : 'default'}
                    onPress={() => setViewMode(mode)}
                    className="capitalize"
                  >
                    {mode}
                  </Button>
                ))}
              </div>
              <Button
                size="sm"
                color="primary"
                startContent={<Plus className="w-4 h-4" />}
              >
                Add Event
              </Button>
            </div>
          </div>

          <div className="flex" style={{ height: '600px' }}>
            <div className="flex-1 flex flex-col">
              <div className="px-4 py-3 border-b border-default-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Button size="sm" isIconOnly variant="light" onPress={goToPrevMonth}>
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <h2 className="text-lg font-semibold text-default-900 min-w-48 text-center">
                    {currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                  </h2>
                  <Button size="sm" isIconOnly variant="light" onPress={goToNextMonth}>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
                <Button size="sm" variant="flat" onPress={goToToday}>
                  Today
                </Button>
              </div>

              {viewMode === 'month' && (
                <div className="flex-1 p-4">
                  <div className="grid grid-cols-7 gap-px bg-default-200 rounded-lg overflow-hidden">
                    {weekDays.map(day => (
                      <div
                        key={day}
                        className="bg-default-100 px-2 py-2 text-center text-xs font-semibold text-default-600"
                      >
                        {day}
                      </div>
                    ))}

                    {calendarDays.map((date, idx) => {
                      if (!date) return <div key={idx} className="bg-content1 min-h-20" />;

                      const dayEvents = getEventsForDate(date);
                      const isCurrentMonthDay = isCurrentMonth(date);

                      return (
                        <button
                          key={idx}
                          onClick={() => setSelectedDate(date)}
                          className={`bg-content1 min-h-24 p-1 text-left transition-all hover:bg-default-50 ${
                            !isCurrentMonthDay ? 'opacity-40' : ''
                          } ${isSelected(date) ? 'ring-2 ring-primary ring-inset' : ''}`}
                        >
                          <div className={`text-sm font-medium mb-1 w-7 h-7 flex items-center justify-center rounded-full ${
                            isToday(date)
                              ? 'bg-primary text-white'
                              : 'text-default-700'
                          }`}>
                            {date.getDate()}
                          </div>
                          <div className="space-y-0.5">
                            {dayEvents.slice(0, 3).map(event => (
                              <Popover key={event.id} placement="right">
                                <PopoverTrigger>
                                  <div
                                    className={`text-xs px-1 py-0.5 rounded truncate text-white cursor-pointer ${event.color}`}
                                  >
                                    {event.isAllDay ? event.title : `${formatTime(event.startTime).replace(' ', '')} ${event.title}`}
                                  </div>
                                </PopoverTrigger>
                                <PopoverContent>
                                  <div className="p-3 max-w-xs">
                                    <div className="font-semibold">{event.title}</div>
                                    <div className="text-xs text-default-500 mt-1">
                                      {event.isAllDay ? 'All Day' : `${formatTime(event.startTime)} - ${formatTime(event.endTime)}`}
                                    </div>
                                    {event.location && (
                                      <div className="flex items-center gap-1 text-xs text-default-500 mt-1">
                                        <MapPin className="w-3 h-3" />
                                        {event.location}
                                      </div>
                                    )}
                                    {event.attendees && (
                                      <div className="flex items-center gap-1 text-xs text-default-500 mt-1">
                                        <Users className="w-3 h-3" />
                                        {event.attendees.map(a => a.name).join(', ')}
                                      </div>
                                    )}
                                  </div>
                                </PopoverContent>
                              </Popover>
                            ))}
                            {dayEvents.length > 3 && (
                              <div className="text-xs text-default-500 px-1">
                                +{dayEvents.length - 3} more
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {viewMode === 'day' && selectedDate && (
                <ScrollShadow className="flex-1 p-4">
                  <div className="space-y-1">
                    {hours.map(hour => {
                      const hourEvents = selectedDateEvents.filter(e =>
                        e.startTime.getHours() === hour
                      );

                      return (
                        <div key={hour} className="flex gap-4 min-h-16 group">
                          <div className="w-16 text-xs text-default-400 text-right pt-1 flex-shrink-0">
                            {hour > 12 ? hour - 12 : hour}:00 {hour >= 12 ? 'PM' : 'AM'}
                          </div>
                          <div className="flex-1 border-t border-default-200 group-hover:border-default-300 pt-1">
                            {hourEvents.map(event => (
                              <div
                                key={event.id}
                                className={`${event.color} text-white p-2 rounded-lg mb-1`}
                              >
                                <div className="font-medium text-sm">{event.title}</div>
                                <div className="text-xs opacity-90">
                                  {formatTime(event.startTime)} - {formatTime(event.endTime)}
                                </div>
                                {event.location && (
                                  <div className="flex items-center gap-1 text-xs opacity-90 mt-1">
                                    <MapPin className="w-3 h-3" />
                                    {event.location}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </ScrollShadow>
              )}

              {viewMode === 'week' && (
                <ScrollShadow className="flex-1">
                  <div className="min-w-[800px]">
                    <div className="grid grid-cols-8 border-b border-default-200">
                      <div className="p-2 border-r border-default-200" />
                      {weekDays.map((day, idx) => {
                        const date = new Date(currentDate);
                        const currentDay = date.getDay();
                        date.setDate(date.getDate() - currentDay + idx);

                        return (
                          <div
                            key={day}
                            className={`p-2 text-center border-r border-default-200 ${
                              isToday(date) ? 'bg-primary/5' : ''
                            }`}
                          >
                            <div className="text-xs text-default-500">{day}</div>
                            <div className={`text-lg font-semibold ${
                              isToday(date) ? 'text-primary' : 'text-default-900'
                            }`}>
                              {date.getDate()}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="divide-y divide-default-200">
                      {hours.map(hour => (
                        <div key={hour} className="grid grid-cols-8 min-h-12">
                          <div className="p-1 text-xs text-default-400 text-right border-r border-default-200">
                            {hour > 12 ? hour - 12 : hour} {hour >= 12 ? 'PM' : 'AM'}
                          </div>
                          {weekDays.map((_, dayIdx) => (
                            <div
                              key={dayIdx}
                              className="border-r border-default-200 p-0.5 hover:bg-default-50"
                            />
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                </ScrollShadow>
              )}
            </div>

            <div className="w-80 border-l border-default-200 flex flex-col">
              <div className="px-4 py-3 border-b border-default-200">
                <h4 className="font-semibold text-default-900">
                  {selectedDate
                    ? selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
                    : 'Select a date'}
                </h4>
                <p className="text-xs text-default-500">
                  {selectedDateEvents.length} events
                </p>
              </div>

              <ScrollShadow className="flex-1 p-4">
                {selectedDateEvents.length === 0 ? (
                  <div className="text-center py-8 text-default-400">
                    <Calendar className="w-12 h-12 mx-auto mb-3 opacity-30" />
                    <p>No events scheduled</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {selectedDateEvents
                      .sort((a, b) => a.startTime.getTime() - b.startTime.getTime())
                      .map(event => (
                        <Card
                          key={event.id}
                          className="shadow-sm border border-default-200"
                          isPressable
                          onPress={() => onEventSelect?.(event)}
                        >
                          <CardBody className="p-3">
                            <div className="flex items-start gap-3">
                              <div className={`w-1 h-full min-h-12 rounded-full ${event.color}`} />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="font-medium text-sm text-default-900">
                                    {event.title}
                                  </div>
                                  <Chip
                                    size="sm"
                                    variant="flat"
                                    startContent={getTypeIcon(event.type)}
                                    className="capitalize"
                                  >
                                    {event.type}
                                  </Chip>
                                </div>

                                <div className="flex items-center gap-1 text-xs text-default-500 mt-1">
                                  <Clock className="w-3 h-3" />
                                  {event.isAllDay
                                    ? 'All Day'
                                    : `${formatTime(event.startTime)} - ${formatTime(event.endTime)}`}
                                </div>

                                {event.location && (
                                  <div className="flex items-center gap-1 text-xs text-default-500 mt-1">
                                    <MapPin className="w-3 h-3" />
                                    {event.location}
                                  </div>
                                )}

                                {event.attendees && event.attendees.length > 0 && (
                                  <div className="flex items-center gap-2 mt-2">
                                    <div className="flex -space-x-2">
                                      {event.attendees.slice(0, 3).map((attendee, i) => (
                                        <Avatar
                                          key={i}
                                          size="sm"
                                          name={attendee.name}
                                          className="border-2 border-content1"
                                        />
                                      ))}
                                    </div>
                                    {event.attendees.length > 3 && (
                                      <span className="text-xs text-default-500">
                                        +{event.attendees.length - 3}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </CardBody>
                        </Card>
                      ))}
                  </div>
                )}
              </ScrollShadow>

              <div className="p-4 border-t border-default-200">
                <Button
                  className="w-full"
                  color="primary"
                  variant="flat"
                  startContent={<Plus className="w-4 h-4" />}
                >
                  Add Event for {selectedDate?.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </Button>
              </div>
            </div>
          </div>
        </CardBody>
      </Card>

      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Meetings', count: events.filter(e => e.type === 'meeting').length, color: 'primary', icon: Video },
          { label: 'Tasks', count: events.filter(e => e.type === 'task').length, color: 'secondary', icon: Briefcase },
          { label: 'Deadlines', count: events.filter(e => e.type === 'deadline').length, color: 'danger', icon: Flag },
          { label: 'Reminders', count: events.filter(e => e.type === 'reminder' || e.type === 'birthday').length, color: 'warning', icon: Clock }
        ].map(stat => (
          <Card key={stat.label} className="shadow-sm border border-default-200">
            <CardBody className="p-4">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg bg-${stat.color}/10`}>
                  <stat.icon className={`w-5 h-5 text-${stat.color}`} />
                </div>
                <div>
                  <div className="text-2xl font-bold text-default-900">{stat.count}</div>
                  <div className="text-xs text-default-500 font-medium">{stat.label}</div>
                </div>
              </div>
            </CardBody>
          </Card>
        ))}
      </div>
    </>
  );
};

export default CalendarView;
