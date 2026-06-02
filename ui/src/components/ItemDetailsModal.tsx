import React, { useState, useEffect } from 'react';
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Button,
  Input,
  Select,
  SelectItem,
  Tabs,
  Tab,
  Chip,
  Divider,
  Card,
  CardBody
} from '@heroui/react';
import { Eye, Edit3, Save, X, Info, Activity, Calendar, Hash } from 'lucide-react';

interface SampleItem {
  id: string;
  name: string;
  value: number;
  status: string;
  createdAt?: string;
}

interface ItemDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: SampleItem | null;
  onSave?: (item: SampleItem) => Promise<void>;
  mode?: 'view' | 'edit';
}

export const ItemDetailsModal: React.FC<ItemDetailsModalProps> = ({
  isOpen,
  onClose,
  item,
  onSave,
  mode: initialMode = 'view'
}) => {
  const [mode, setMode] = useState<'view' | 'edit'>(initialMode);
  const [editedItem, setEditedItem] = useState<SampleItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (item) {
      setEditedItem({ ...item });
    }
    setMode(initialMode);
  }, [item, initialMode, isOpen]);

  const handleSave = async () => {
    if (!editedItem || !onSave) return;

    setSaving(true);
    setError(null);

    try {
      await onSave(editedItem);
      setMode('view');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (item) {
      setEditedItem({ ...item });
    }
    setMode('view');
    setError(null);
  };

  if (!item || !editedItem) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      classNames={{
        backdrop: "bg-black/50 backdrop-blur-sm",
        base: "border border-default-200 bg-content1",
        header: "border-b border-default-200",
        footer: "border-t border-default-200"
      }}
    >
      <ModalContent>
        <ModalHeader className="flex flex-col gap-1 pb-4">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${mode === 'edit' ? 'bg-warning/10' : 'bg-primary/10'}`}>
              {mode === 'edit' ? (
                <Edit3 className="w-5 h-5 text-warning" />
              ) : (
                <Eye className="w-5 h-5 text-primary" />
              )}
            </div>
            <div>
              <h2 className="text-lg font-semibold text-default-900">
                {mode === 'edit' ? 'Edit Item' : 'Item Details'}
              </h2>
              <p className="text-sm text-default-500">
                {mode === 'edit' ? 'Update item information' : 'View item information'}
              </p>
            </div>
          </div>
        </ModalHeader>

        <ModalBody className="py-4">
          <Tabs
            selectedKey={mode}
            onSelectionChange={(key) => setMode(key as 'view' | 'edit')}
            variant="underlined"
            color="primary"
            classNames={{
              tabList: "gap-6",
              tab: "px-0 h-10",
              cursor: "bg-primary"
            }}
          >
            <Tab
              key="view"
              title={
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4" />
                  <span>View</span>
                </div>
              }
            >
              <div className="space-y-4 pt-4">
                <Card className="border border-default-200 shadow-sm">
                  <CardBody className="p-4 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-default-100">
                        <Hash className="w-4 h-4 text-default-600" />
                      </div>
                      <div>
                        <div className="text-xs text-default-500 font-medium">ID</div>
                        <div className="font-mono text-sm text-default-900">{item.id}</div>
                      </div>
                    </div>

                    <Divider />

                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-default-100">
                        <Info className="w-4 h-4 text-default-600" />
                      </div>
                      <div>
                        <div className="text-xs text-default-500 font-medium">Name</div>
                        <div className="text-lg font-semibold text-default-900">{item.name}</div>
                      </div>
                    </div>

                    <Divider />

                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-primary/10">
                        <Activity className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <div className="text-xs text-default-500 font-medium">Value</div>
                        <div className="text-2xl font-bold text-primary">{item.value} <span className="text-sm font-normal text-default-400">pts</span></div>
                      </div>
                    </div>

                    <Divider />

                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${item.status === 'active' ? 'bg-success/10' : 'bg-default-100'}`}>
                        <div className={`w-4 h-4 rounded-full ${item.status === 'active' ? 'bg-success' : 'bg-default-300'}`} />
                      </div>
                      <div>
                        <div className="text-xs text-default-500 font-medium">Status</div>
                        <Chip
                          size="sm"
                          variant="flat"
                          color={item.status === 'active' ? 'success' : 'default'}
                          className="mt-1"
                        >
                          {item.status}
                        </Chip>
                      </div>
                    </div>

                    {item.createdAt && (
                      <>
                        <Divider />
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-default-100">
                            <Calendar className="w-4 h-4 text-default-600" />
                          </div>
                          <div>
                            <div className="text-xs text-default-500 font-medium">Created</div>
                            <div className="text-sm text-default-700">{new Date(item.createdAt).toLocaleString()}</div>
                          </div>
                        </div>
                      </>
                    )}
                  </CardBody>
                </Card>
              </div>
            </Tab>

            <Tab
              key="edit"
              title={
                <div className="flex items-center gap-2">
                  <Edit3 className="w-4 h-4" />
                  <span>Edit</span>
                </div>
              }
            >
              <div className="space-y-4 pt-4">
                {error && (
                  <div className="p-3 rounded-lg bg-danger/10 border border-danger/20">
                    <p className="text-sm text-danger">{error}</p>
                  </div>
                )}

                <div>
                  <label className="text-sm font-medium text-default-700 mb-2 block">Name</label>
                  <Input
                    value={editedItem.name}
                    onValueChange={(value) => setEditedItem({ ...editedItem, name: value })}
                    placeholder="Enter item name"
                    variant="bordered"
                    size="lg"
                    startContent={<Info className="w-4 h-4 text-default-400" />}
                    classNames={{
                      inputWrapper: "border-default-200 hover:border-primary focus-within:border-primary"
                    }}
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-default-700 mb-2 block">Value</label>
                  <Input
                    type="number"
                    value={String(editedItem.value)}
                    onValueChange={(value) => setEditedItem({ ...editedItem, value: parseInt(value) || 0 })}
                    placeholder="Enter value"
                    variant="bordered"
                    size="lg"
                    startContent={<Activity className="w-4 h-4 text-default-400" />}
                    endContent={<span className="text-xs text-default-400">pts</span>}
                    classNames={{
                      inputWrapper: "border-default-200 hover:border-primary focus-within:border-primary"
                    }}
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-default-700 mb-2 block">Status</label>
                  <Select
                    selectedKeys={[editedItem.status]}
                    onSelectionChange={(keys) => {
                      const selected = Array.from(keys)[0] as string;
                      if (selected) {
                        setEditedItem({ ...editedItem, status: selected });
                      }
                    }}
                    variant="bordered"
                    size="lg"
                    classNames={{
                      trigger: "border-default-200 hover:border-primary data-[focus=true]:border-primary"
                    }}
                  >
                    <SelectItem key="active" startContent={<div className="w-2 h-2 rounded-full bg-success" />}>
                      Active
                    </SelectItem>
                    <SelectItem key="inactive" startContent={<div className="w-2 h-2 rounded-full bg-default-300" />}>
                      Inactive
                    </SelectItem>
                    <SelectItem key="pending" startContent={<div className="w-2 h-2 rounded-full bg-warning" />}>
                      Pending
                    </SelectItem>
                  </Select>
                </div>
              </div>
            </Tab>
          </Tabs>
        </ModalBody>

        <ModalFooter className="pt-4">
          {mode === 'edit' ? (
            <div className="flex gap-2 w-full">
              <Button
                variant="flat"
                onPress={handleCancel}
                startContent={<X className="w-4 h-4" />}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                color="primary"
                onPress={handleSave}
                isLoading={saving}
                startContent={!saving && <Save className="w-4 h-4" />}
                className="flex-1"
              >
                Save Changes
              </Button>
            </div>
          ) : (
            <div className="flex gap-2 w-full">
              <Button
                variant="flat"
                onPress={onClose}
                className="flex-1"
              >
                Close
              </Button>
              <Button
                color="warning"
                variant="flat"
                onPress={() => setMode('edit')}
                startContent={<Edit3 className="w-4 h-4" />}
                className="flex-1"
              >
                Edit Item
              </Button>
            </div>
          )}
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default ItemDetailsModal;
