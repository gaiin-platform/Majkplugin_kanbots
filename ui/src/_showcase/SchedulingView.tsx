/**
 * SchedulingView - Task scheduling and timeline management
 *
 * @showcase This component is in _showcase/ for reference.
 * @requires (no additional dependencies - uses HeroUI only)
 * @usage Copy to components/, import in App.tsx
 *
 * Features:
 * - Timeline and list view modes
 * - Task progress bars and status indicators
 * - Assignee avatars and priority colors
 * - Filtering by status, quick actions sidebar
 */
import React, { useState, useMemo } from 'react';
import {
  Card,
  CardBody,
  Button,
  Chip,
  Tooltip,
  ScrollShadow,
  Input,
  Textarea,
  Select,
  SelectItem,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
  Avatar,
  Progress
} from '@heroui/react';
import {
  Calendar,
  Clock,
  Plus,
  ChevronLeft,
  ChevronRight,
  Users,
  MapPin,
  Bell,
  Repeat,
  Tag,
  CheckCircle2,
  Circle,
  AlertCircle,
  Timer,
  Play,
  Pause,
  MoreHorizontal,
  Filter,
  Search,
  CalendarDays,
  CalendarClock,
  ListTodo,
  Zap
} from 'lucide-react';

interface ScheduledTask {
  id: string;
  title: string;
  description?: string;
  startTime: Date;
  endTime: Date;
  priority: 'high' | 'medium' | 'low';
  status: 'scheduled' | 'in_progress' | 'completed' | 'overdue';
  category: string;
  assignees: { name: string; avatar?: string }[];
  location?: string;
  recurrence?: 'daily' | 'weekly' | 'monthly' | 'none';
  reminders: number[];
  progress?: number;
}

const SAMPLE_TASKS: ScheduledTask[] = [
  {
    id: '1',
    title: 'Team Standup',
    description: 'Daily sync with the engineering team',
    startTime: new Date(Date.now() + 1000 * 60 * 30),
    endTime: new Date(Date.now() + 1000 * 60 * 45),
    priority: 'high',
    status: 'scheduled',
    category: 'Meeting',
    assignees: [
      { name: 'Alice Chen' },
      { name: 'Bob Smith' },
      { name: 'Carol White' }
    ],
    location: 'Zoom - Engineering Room',
    recurrence: 'daily',
    reminders: [15, 5]
  },
  {
    id: '2',
    title: 'Code Review: Auth Module',
    description: 'Review PR #423 for the new authentication flow',
    startTime: new Date(Date.now() + 1000 * 60 * 60 * 2),
    endTime: new Date(Date.now() + 1000 * 60 * 60 * 3),
    priority: 'high',
    status: 'scheduled',
    category: 'Development',
    assignees: [{ name: 'David Lee' }],
    recurrence: 'none',
    reminders: [30],
    progress: 0
  },
  {
    id: '3',
    title: 'Sprint Planning',
    description: 'Plan tasks for Sprint 24',
    startTime: new Date(Date.now() + 1000 * 60 * 60 * 24),
    endTime: new Date(Date.now() + 1000 * 60 * 60 * 26),
    priority: 'medium',
    status: 'scheduled',
    category: 'Meeting',
    assignees: [
      { name: 'Alice Chen' },
      { name: 'Eva Martinez' }
    ],
    location: 'Conference Room A',
    recurrence: 'weekly',
    reminders: [60, 15]
  },
  {
    id: '4',
    title: 'Database Migration',
    description: 'Migrate user data to new schema',
    startTime: new Date(Date.now() - 1000 * 60 * 30),
    endTime: new Date(Date.now() + 1000 * 60 * 90),
    priority: 'high',
    status: 'in_progress',
    category: 'DevOps',
    assignees: [{ name: 'Frank Wilson' }],
    recurrence: 'none',
    reminders: [],
    progress: 65
  },
  {
    id: '5',
    title: 'Client Demo',
    description: 'Product demo for Acme Corp',
    startTime: new Date(Date.now() + 1000 * 60 * 60 * 48),
    endTime: new Date(Date.now() + 1000 * 60 * 60 * 49),
    priority: 'high',
    status: 'scheduled',
    category: 'Sales',
    assignees: [
      { name: 'Grace Kim' },
      { name: 'Henry Brown' }
    ],
    location: 'Virtual - Client Link',
    recurrence: 'none',
    reminders: [60, 30, 15]
  },
  {
    id: '6',
    title: 'Weekly Report',
    description: 'Compile and send weekly progress report',
    startTime: new Date(Date.now() - 1000 * 60 * 60 * 2),
    endTime: new Date(Date.now() - 1000 * 60 * 60),
    priority: 'medium',
    status: 'completed',
    category: 'Admin',
    assignees: [{ name: 'Alice Chen' }],
    recurrence: 'weekly',
    reminders: [30],
    progress: 100
  },
  {
    id: '7',
    title: 'Security Audit Review',
    description: 'Review findings from Q4 security audit',
    startTime: new Date(Date.now() - 1000 * 60 * 60 * 24),
    endTime: new Date(Date.now() - 1000 * 60 * 60 * 23),
    priority: 'high',
    status: 'overdue',
    category: 'Security',
    assignees: [{ name: 'Ivan Chen' }],
    recurrence: 'none',
    reminders: [60]
  }
];

const formatTime = (date: Date) => {
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
};

const formatDate = (date: Date) => {
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
};

const getTimeUntil = (date: Date) => {
  const diff = date.getTime() - Date.now();
  if (diff < 0) return 'Overdue';
  if (diff < 1000 * 60) return 'Starting now';
  if (diff < 1000 * 60 * 60) return `In ${Math.round(diff / (1000 * 60))} min`;
  if (diff < 1000 * 60 * 60 * 24) return `In ${Math.round(diff / (1000 * 60 * 60))} hours`;
  return `In ${Math.round(diff / (1000 * 60 * 60 * 24))} days`;
};

const getPriorityColor = (priority: ScheduledTask['priority']) => {
  switch (priority) {
    case 'high': return 'danger';
    case 'medium': return 'warning';
    case 'low': return 'success';
  }
};

const getStatusColor = (status: ScheduledTask['status']) => {
  switch (status) {
    case 'scheduled': return 'primary';
    case 'in_progress': return 'warning';
    case 'completed': return 'success';
    case 'overdue': return 'danger';
  }
};

const getStatusIcon = (status: ScheduledTask['status']) => {
  switch (status) {
    case 'scheduled': return <Circle className="w-3 h-3" />;
    case 'in_progress': return <Play className="w-3 h-3" />;
    case 'completed': return <CheckCircle2 className="w-3 h-3" />;
    case 'overdue': return <AlertCircle className="w-3 h-3" />;
  }
};

const getCategoryColor = (category: string) => {
  const colors: Record<string, string> = {
    'Meeting': 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
    'Development': 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
    'DevOps': 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
    'Sales': 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
    'Admin': 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400',
    'Security': 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
  };
  return colors[category] || 'bg-default-100 text-default-700';
};

interface SchedulingViewProps {
  onTaskSelect?: (task: ScheduledTask) => void;
}

export const SchedulingView: React.FC<SchedulingViewProps> = ({ onTaskSelect }) => {
  const [selectedTask, setSelectedTask] = useState<ScheduledTask | null>(null);
  const [viewMode, setViewMode] = useState<'timeline' | 'list'>('timeline');
  const [statusFilter, setStatusFilter] = useState<ScheduledTask['status'] | 'all'>('all');
  const { isOpen, onOpen, onClose } = useDisclosure();

  const filteredTasks = useMemo(() => {
    let tasks = [...SAMPLE_TASKS];
    if (statusFilter !== 'all') {
      tasks = tasks.filter(t => t.status === statusFilter);
    }
    return tasks.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
  }, [statusFilter]);

  const upcomingTasks = filteredTasks.filter(t => t.status === 'scheduled' || t.status === 'in_progress');
  const todayTasks = filteredTasks.filter(t => {
    const today = new Date();
    return t.startTime.toDateString() === today.toDateString();
  });

  const handleTaskClick = (task: ScheduledTask) => {
    setSelectedTask(task);
    onTaskSelect?.(task);
  };

  return (
    <>
      <Card className="shadow-md border border-default-200">
        <CardBody className="p-0">
          <div className="px-4 py-3 border-b border-default-200 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <CalendarClock className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold text-default-900">Task Scheduler</h3>
                <p className="text-xs text-default-500">
                  {upcomingTasks.length} upcoming • {todayTasks.length} today
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex bg-default-100 rounded-lg p-0.5">
                <Button
                  size="sm"
                  variant={viewMode === 'timeline' ? 'solid' : 'light'}
                  color={viewMode === 'timeline' ? 'primary' : 'default'}
                  onPress={() => setViewMode('timeline')}
                  isIconOnly
                >
                  <CalendarDays className="w-4 h-4" />
                </Button>
                <Button
                  size="sm"
                  variant={viewMode === 'list' ? 'solid' : 'light'}
                  color={viewMode === 'list' ? 'primary' : 'default'}
                  onPress={() => setViewMode('list')}
                  isIconOnly
                >
                  <ListTodo className="w-4 h-4" />
                </Button>
              </div>
              <Tooltip content="Filter tasks">
                <Button isIconOnly size="sm" variant="light">
                  <Filter className="w-4 h-4" />
                </Button>
              </Tooltip>
              <Button
                size="sm"
                color="primary"
                onPress={onOpen}
                startContent={<Plus className="w-4 h-4" />}
              >
                Schedule
              </Button>
            </div>
          </div>

          <div className="flex" style={{ height: '500px' }}>
            <div className="flex-1 flex flex-col">
              <div className="px-4 py-2 border-b border-default-200 flex items-center gap-2">
                <Button size="sm" isIconOnly variant="light">
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <span className="font-medium text-sm">
                  {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                </span>
                <Button size="sm" isIconOnly variant="light">
                  <ChevronRight className="w-4 h-4" />
                </Button>
                <div className="flex-1" />
                <div className="flex gap-1">
                  {(['all', 'scheduled', 'in_progress', 'completed', 'overdue'] as const).map(status => (
                    <Chip
                      key={status}
                      size="sm"
                      variant={statusFilter === status ? 'solid' : 'flat'}
                      color={status === 'all' ? 'default' : getStatusColor(status)}
                      className="cursor-pointer capitalize"
                      onClick={() => setStatusFilter(status)}
                    >
                      {status === 'all' ? 'All' : status.replace('_', ' ')}
                    </Chip>
                  ))}
                </div>
              </div>

              <ScrollShadow className="flex-1 p-4">
                {viewMode === 'timeline' ? (
                  <div className="space-y-3">
                    {filteredTasks.map((task, idx) => {
                      const isFirst = idx === 0 || formatDate(filteredTasks[idx - 1].startTime) !== formatDate(task.startTime);
                      return (
                        <React.Fragment key={task.id}>
                          {isFirst && (
                            <div className="flex items-center gap-2 pt-2 pb-1">
                              <div className="text-xs font-semibold text-default-500 uppercase tracking-wide">
                                {formatDate(task.startTime)}
                              </div>
                              <div className="flex-1 h-px bg-default-200" />
                            </div>
                          )}
                          <button
                            onClick={() => handleTaskClick(task)}
                            className={`w-full p-4 rounded-xl text-left transition-all border ${
                              selectedTask?.id === task.id
                                ? 'bg-primary/5 border-primary/30 shadow-md'
                                : 'bg-content1 border-default-200 hover:border-default-300 hover:shadow-sm'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <div className="flex flex-col items-center">
                                <div className="text-sm font-semibold text-default-900">
                                  {formatTime(task.startTime)}
                                </div>
                                <div className="text-xs text-default-400">
                                  {formatTime(task.endTime)}
                                </div>
                                <div className={`mt-2 w-1 flex-1 rounded-full ${
                                  task.status === 'in_progress' ? 'bg-warning' :
                                  task.status === 'completed' ? 'bg-success' :
                                  task.status === 'overdue' ? 'bg-danger' : 'bg-primary'
                                }`} style={{ minHeight: '20px' }} />
                              </div>

                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <div className="font-semibold text-default-900">{task.title}</div>
                                    {task.description && (
                                      <div className="text-sm text-default-500 mt-0.5 line-clamp-1">
                                        {task.description}
                                      </div>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2 flex-shrink-0">
                                    <Chip
                                      size="sm"
                                      color={getStatusColor(task.status)}
                                      variant="flat"
                                      startContent={getStatusIcon(task.status)}
                                    >
                                      {task.status === 'in_progress' ? 'In Progress' : task.status}
                                    </Chip>
                                  </div>
                                </div>

                                <div className="flex items-center gap-3 mt-3 flex-wrap">
                                  <span className={`text-xs px-2 py-0.5 rounded-full ${getCategoryColor(task.category)}`}>
                                    {task.category}
                                  </span>
                                  <Chip size="sm" variant="flat" color={getPriorityColor(task.priority)}>
                                    {task.priority}
                                  </Chip>
                                  {task.location && (
                                    <div className="flex items-center gap-1 text-xs text-default-500">
                                      <MapPin className="w-3 h-3" />
                                      {task.location}
                                    </div>
                                  )}
                                  {task.recurrence !== 'none' && (
                                    <div className="flex items-center gap-1 text-xs text-default-500">
                                      <Repeat className="w-3 h-3" />
                                      {task.recurrence}
                                    </div>
                                  )}
                                </div>

                                {task.progress !== undefined && task.progress > 0 && (
                                  <div className="mt-3">
                                    <div className="flex items-center justify-between text-xs mb-1">
                                      <span className="text-default-500">Progress</span>
                                      <span className="font-medium">{task.progress}%</span>
                                    </div>
                                    <Progress
                                      value={task.progress}
                                      size="sm"
                                      color={task.progress === 100 ? 'success' : 'primary'}
                                    />
                                  </div>
                                )}

                                <div className="flex items-center justify-between mt-3">
                                  <div className="flex -space-x-2">
                                    {task.assignees.slice(0, 3).map((assignee, i) => (
                                      <Tooltip key={i} content={assignee.name}>
                                        <Avatar
                                          size="sm"
                                          name={assignee.name}
                                          className="border-2 border-content1"
                                        />
                                      </Tooltip>
                                    ))}
                                    {task.assignees.length > 3 && (
                                      <div className="w-8 h-8 rounded-full bg-default-200 flex items-center justify-center text-xs font-medium border-2 border-content1">
                                        +{task.assignees.length - 3}
                                      </div>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1 text-xs">
                                    <Timer className="w-3 h-3 text-default-400" />
                                    <span className={
                                      task.status === 'overdue' ? 'text-danger font-medium' :
                                      task.status === 'in_progress' ? 'text-warning font-medium' :
                                      'text-default-500'
                                    }>
                                      {getTimeUntil(task.startTime)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </button>
                        </React.Fragment>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {filteredTasks.map(task => (
                      <button
                        key={task.id}
                        onClick={() => handleTaskClick(task)}
                        className={`w-full p-3 rounded-lg text-left transition-all flex items-center gap-3 ${
                          selectedTask?.id === task.id
                            ? 'bg-primary/10 border border-primary/30'
                            : 'hover:bg-default-100 border border-transparent'
                        }`}
                      >
                        <div className={`w-1 h-10 rounded-full ${
                          task.status === 'in_progress' ? 'bg-warning' :
                          task.status === 'completed' ? 'bg-success' :
                          task.status === 'overdue' ? 'bg-danger' : 'bg-primary'
                        }`} />
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm text-default-900">{task.title}</div>
                          <div className="text-xs text-default-500">
                            {formatTime(task.startTime)} - {formatTime(task.endTime)}
                          </div>
                        </div>
                        <Chip size="sm" color={getStatusColor(task.status)} variant="flat">
                          {task.status}
                        </Chip>
                      </button>
                    ))}
                  </div>
                )}
              </ScrollShadow>
            </div>

            <div className="w-80 border-l border-default-200 flex flex-col">
              <div className="px-4 py-3 border-b border-default-200">
                <h4 className="font-semibold text-default-900">Quick Actions</h4>
              </div>
              <div className="p-4 space-y-3">
                <Button
                  className="w-full justify-start"
                  variant="flat"
                  startContent={<Zap className="w-4 h-4 text-warning" />}
                >
                  Start Focus Session
                </Button>
                <Button
                  className="w-full justify-start"
                  variant="flat"
                  startContent={<Bell className="w-4 h-4 text-primary" />}
                >
                  Set Reminder
                </Button>
                <Button
                  className="w-full justify-start"
                  variant="flat"
                  startContent={<Users className="w-4 h-4 text-secondary" />}
                >
                  Schedule Meeting
                </Button>
              </div>

              <div className="px-4 py-3 border-t border-default-200">
                <h4 className="font-semibold text-default-900 mb-3">Today's Summary</h4>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-default-600">Scheduled</span>
                    <Chip size="sm" color="primary" variant="flat">
                      {SAMPLE_TASKS.filter(t => t.status === 'scheduled').length}
                    </Chip>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-default-600">In Progress</span>
                    <Chip size="sm" color="warning" variant="flat">
                      {SAMPLE_TASKS.filter(t => t.status === 'in_progress').length}
                    </Chip>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-default-600">Completed</span>
                    <Chip size="sm" color="success" variant="flat">
                      {SAMPLE_TASKS.filter(t => t.status === 'completed').length}
                    </Chip>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-default-600">Overdue</span>
                    <Chip size="sm" color="danger" variant="flat">
                      {SAMPLE_TASKS.filter(t => t.status === 'overdue').length}
                    </Chip>
                  </div>
                </div>
              </div>

              <div className="flex-1" />

              <div className="p-4 border-t border-default-200">
                <div className="text-xs text-default-500 mb-2">Overall Progress Today</div>
                <Progress
                  value={
                    (SAMPLE_TASKS.filter(t => t.status === 'completed').length / SAMPLE_TASKS.length) * 100
                  }
                  color="success"
                  showValueLabel
                  className="max-w-full"
                />
              </div>
            </div>
          </div>
        </CardBody>
      </Card>

      <Modal isOpen={isOpen} onClose={onClose} size="2xl">
        <ModalContent>
          <ModalHeader>Schedule New Task</ModalHeader>
          <ModalBody>
            <div className="space-y-4">
              <Input
                label="Task Title"
                placeholder="Enter task title"
                variant="bordered"
              />
              <Textarea
                label="Description"
                placeholder="Enter task description"
                variant="bordered"
              />
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Start Date & Time"
                  type="datetime-local"
                  variant="bordered"
                />
                <Input
                  label="End Date & Time"
                  type="datetime-local"
                  variant="bordered"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Select label="Priority" variant="bordered" defaultSelectedKeys={['medium']}>
                  <SelectItem key="high">High</SelectItem>
                  <SelectItem key="medium">Medium</SelectItem>
                  <SelectItem key="low">Low</SelectItem>
                </Select>
                <Select label="Category" variant="bordered">
                  <SelectItem key="meeting">Meeting</SelectItem>
                  <SelectItem key="development">Development</SelectItem>
                  <SelectItem key="devops">DevOps</SelectItem>
                  <SelectItem key="sales">Sales</SelectItem>
                  <SelectItem key="admin">Admin</SelectItem>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Select label="Recurrence" variant="bordered" defaultSelectedKeys={['none']}>
                  <SelectItem key="none">No Repeat</SelectItem>
                  <SelectItem key="daily">Daily</SelectItem>
                  <SelectItem key="weekly">Weekly</SelectItem>
                  <SelectItem key="monthly">Monthly</SelectItem>
                </Select>
                <Input
                  label="Location"
                  placeholder="Add location"
                  variant="bordered"
                  startContent={<MapPin className="w-4 h-4 text-default-400" />}
                />
              </div>
            </div>
          </ModalBody>
          <ModalFooter>
            <Button variant="flat" onPress={onClose}>Cancel</Button>
            <Button color="primary" onPress={onClose}>Schedule Task</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
};

export default SchedulingView;
