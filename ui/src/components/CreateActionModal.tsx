/**
 * Create Action Modal
 *
 * Modal for creating new actions with format and type options.
 * Based on ExportReportModal design patterns:
 * - Button groups for selections
 * - Proper section labels
 * - Dividers between sections
 * - Success/error states
 */

import React, { useState, useCallback, useEffect } from 'react';
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Button,
  Input,
  Divider,
  Card,
  CardBody,
  Tooltip,
  Slider
} from '@heroui/react';
import {
  Zap,
  FileText,
  Check,
  AlertCircle,
  Sparkles,
  Clock,
  Target,
  ArrowRight,
  StickyNote
} from 'lucide-react';

interface CreateActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (data: { name: string; value: number; type?: string; priority?: string }) => Promise<void>;
  isLoading?: boolean;
}

type ActionType = 'task' | 'note' | 'reminder';
type Priority = 'low' | 'medium' | 'high';

const TYPE_OPTIONS: { value: ActionType; label: string; icon: React.ReactNode; description: string }[] = [
  { value: 'task', label: 'Task', icon: <Target className="w-4 h-4" />, description: 'Something to complete' },
  { value: 'note', label: 'Note', icon: <StickyNote className="w-4 h-4" />, description: 'Information to remember' },
  { value: 'reminder', label: 'Reminder', icon: <Clock className="w-4 h-4" />, description: 'Time-based alert' }
];

const PRIORITY_OPTIONS: { value: Priority; label: string; color: 'default' | 'warning' | 'danger' }[] = [
  { value: 'low', label: 'Low', color: 'default' },
  { value: 'medium', label: 'Medium', color: 'warning' },
  { value: 'high', label: 'High', color: 'danger' }
];

export const CreateActionModal: React.FC<CreateActionModalProps> = ({
  isOpen,
  onClose,
  onCreate,
  isLoading = false
}) => {
  const [name, setName] = useState('');
  const [value, setValue] = useState(50);
  const [type, setType] = useState<ActionType>('task');
  const [priority, setPriority] = useState<Priority>('medium');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setName('');
      setValue(50);
      setType('task');
      setPriority('medium');
      setError(null);
      setSuccess(false);
    }
  }, [isOpen]);

  const handleSubmit = useCallback(async () => {
    if (!name.trim()) {
      setError('Please enter a name');
      return;
    }

    setError(null);
    try {
      await onCreate({ name: name.trim(), value, type, priority });
      setSuccess(true);
    } catch (err: any) {
      setError(err.message || 'Failed to create action');
    }
  }, [name, value, type, priority, onCreate]);

  const resetAndClose = useCallback(() => {
    setName('');
    setValue(50);
    setType('task');
    setPriority('medium');
    setError(null);
    setSuccess(false);
    onClose();
  }, [onClose]);

  const canSubmit = name.trim().length > 0 && !isLoading;

  return (
    <Modal
      isOpen={isOpen}
      onClose={resetAndClose}
      size="lg"
      isDismissable={!isLoading}
      scrollBehavior="inside"
    >
      <ModalContent>
        <ModalHeader className="pb-2 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Zap className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-xl font-semibold">
              {success ? 'Action Created' : 'New Action'}
            </h2>
            <p className="text-sm text-default-500 font-normal">
              {success ? 'Your action was created successfully' : 'Create a new action item'}
            </p>
          </div>
        </ModalHeader>

        <ModalBody className="gap-4 py-4">
          {/* Success State */}
          {success && (
            <div className="bg-success-50 dark:bg-success-900/20 border border-success-200 dark:border-success-800 rounded-large p-4">
              <div className="flex items-center gap-2 text-success font-medium">
                <Check className="w-5 h-5" />
                <span>Action Created!</span>
              </div>
              <div className="mt-3 text-sm text-success-700 dark:text-success-300">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 flex-shrink-0" />
                  <span><strong>{name}</strong> has been added to your items</span>
                </div>
              </div>
            </div>
          )}

          {/* Error State */}
          {error && (
            <div className="bg-danger-50 dark:bg-danger-900/20 border border-danger-200 dark:border-danger-800 rounded-large p-4">
              <div className="flex items-center gap-2 text-danger font-medium">
                <AlertCircle className="w-5 h-5" />
                <span>Error</span>
              </div>
              <div className="mt-1 text-sm text-danger-600 dark:text-danger-300">{error}</div>
            </div>
          )}

          {!success && (
            <>
              {/* Name Input */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-default-700">Name</label>
                <Input
                  value={name}
                  onValueChange={setName}
                  placeholder="Enter action name..."
                  size="lg"
                  isDisabled={isLoading}
                  autoFocus
                  startContent={<FileText className="w-4 h-4 text-default-400" />}
                />
              </div>

              <Divider />

              {/* Type Selection */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-default-700">Type</label>
                <div className="grid grid-cols-3 gap-2">
                  {TYPE_OPTIONS.map((opt) => (
                    <Card
                      key={opt.value}
                      isPressable
                      onPress={() => setType(opt.value)}
                      className={`transition-all relative ${
                        type === opt.value
                          ? 'border-2 border-primary bg-primary-50 dark:bg-primary-900/20'
                          : 'border border-default-200 hover:border-default-400'
                      }`}
                    >
                      <CardBody className="p-3">
                        <div className="flex flex-col items-center text-center gap-2">
                          <div className={`p-2 rounded-lg ${
                            type === opt.value
                              ? 'bg-primary/20 text-primary'
                              : 'bg-default-100 text-default-600'
                          }`}>
                            {opt.icon}
                          </div>
                          <div>
                            <div className="font-medium text-sm">{opt.label}</div>
                            <div className="text-xs text-default-500">{opt.description}</div>
                          </div>
                          {type === opt.value && (
                            <Check className="w-4 h-4 text-primary absolute top-2 right-2" />
                          )}
                        </div>
                      </CardBody>
                    </Card>
                  ))}
                </div>
              </div>

              <Divider />

              {/* Priority Selection */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-default-700">Priority</label>
                  <div className="flex items-center gap-0.5 bg-default-100 rounded-lg p-0.5">
                    {PRIORITY_OPTIONS.map((opt) => (
                      <Tooltip key={opt.value} content={`${opt.label} priority`}>
                        <Button
                          size="sm"
                          variant={priority === opt.value ? 'solid' : 'light'}
                          color={priority === opt.value ? opt.color : 'default'}
                          onPress={() => setPriority(opt.value)}
                          className="h-7 min-w-[60px]"
                        >
                          {opt.label}
                        </Button>
                      </Tooltip>
                    ))}
                  </div>
                </div>
              </div>

              <Divider />

              {/* Value Slider */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-default-700">Value Points</label>
                  <span className="text-sm font-bold text-primary">{value} pts</span>
                </div>
                <Slider
                  size="md"
                  step={5}
                  maxValue={100}
                  minValue={0}
                  value={value}
                  onChange={(v) => setValue(Array.isArray(v) ? v[0] : v)}
                  className="max-w-full"
                  color="primary"
                  showSteps={true}
                  marks={[
                    { value: 0, label: '0' },
                    { value: 25, label: '25' },
                    { value: 50, label: '50' },
                    { value: 75, label: '75' },
                    { value: 100, label: '100' }
                  ]}
                />
                <p className="text-xs text-default-500">
                  Assign a value to track the importance or effort of this action
                </p>
              </div>

              {/* Preview */}
              <div className="bg-default-50 dark:bg-default-100/5 rounded-lg p-4 border border-default-200">
                <div className="text-xs text-default-500 uppercase tracking-wide mb-2">Preview</div>
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${
                    priority === 'high' ? 'bg-danger/10 text-danger' :
                    priority === 'medium' ? 'bg-warning/10 text-warning' :
                    'bg-default-100 text-default-600'
                  }`}>
                    {TYPE_OPTIONS.find(t => t.value === type)?.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-default-900 truncate">
                      {name || 'Untitled Action'}
                    </div>
                    <div className="text-xs text-default-500">
                      {TYPE_OPTIONS.find(t => t.value === type)?.label} • {priority} priority • {value} pts
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </ModalBody>

        <ModalFooter className="pt-2 border-t border-default-200">
          {success ? (
            <div className="flex gap-2 w-full">
              <Button
                variant="flat"
                onPress={() => {
                  setSuccess(false);
                  setName('');
                  setValue(50);
                  setType('task');
                  setPriority('medium');
                }}
                className="flex-1"
                startContent={<Zap className="w-4 h-4" />}
              >
                Create Another
              </Button>
              <Button
                color="primary"
                onPress={resetAndClose}
                className="flex-1"
              >
                Done
              </Button>
            </div>
          ) : (
            <>
              <Button
                color="danger"
                variant="light"
                onPress={resetAndClose}
                isDisabled={isLoading}
              >
                Cancel
              </Button>
              <Button
                color="primary"
                onPress={handleSubmit}
                isLoading={isLoading}
                isDisabled={!canSubmit}
                endContent={!isLoading && <ArrowRight className="w-4 h-4" />}
              >
                {isLoading ? 'Creating...' : 'Create Action'}
              </Button>
            </>
          )}
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default CreateActionModal;
