import { Router } from 'express';
import * as controller from '../controllers/workspace.controller.js';
import { authMiddleware } from '../middleware/auth.middleware.js';
import { requireDatabase } from '../middleware/database.middleware.js';
import { homeworkUpload } from '../middleware/homework-upload.middleware.js';
import { roleMiddleware } from '../middleware/role.middleware.js';

export const workspaceRouter = Router();
workspaceRouter.use(requireDatabase, authMiddleware);
workspaceRouter.get('/', controller.getWorkspace);
workspaceRouter.post('/students', roleMiddleware('teacher', 'admin'), controller.linkStudent);
workspaceRouter.delete('/students/:id', roleMiddleware('teacher', 'admin'), controller.unlinkStudent);
// Уровень ученика: поставить, поправить или перевести на следующий.
workspaceRouter.patch('/students/:id/level', roleMiddleware('teacher', 'admin'), controller.setStudentLevel);
// Заявки новых учеников: добавить одной кнопкой или скрыть.
workspaceRouter.post('/requests/:id/accept', roleMiddleware('teacher', 'admin'), controller.acceptStudentRequest);
workspaceRouter.delete('/requests/:id', roleMiddleware('teacher', 'admin'), controller.declineStudentRequest);
// Группы учеников: задание, отправленное группе, получает каждый участник.
workspaceRouter.post('/groups', roleMiddleware('teacher', 'admin'), controller.createGroup);
workspaceRouter.patch('/groups/:id', roleMiddleware('teacher', 'admin'), controller.updateGroup);
workspaceRouter.delete('/groups/:id', roleMiddleware('teacher', 'admin'), controller.deleteGroup);
// Расписание изменяет только учитель; ученик получает его через общий workspace.
workspaceRouter.get('/lessons', controller.getLessons);
workspaceRouter.post('/lessons', roleMiddleware('teacher', 'admin'), controller.createLesson);
workspaceRouter.patch('/lessons/:id/status', roleMiddleware('teacher', 'admin'), controller.updateLessonStatus);
workspaceRouter.patch('/lessons/:id/correction', roleMiddleware('teacher', 'admin'), controller.correctLessonStatus);
// Ученик не пришёл (для проведённого урока), правка и полное удаление урока.
workspaceRouter.patch('/lessons/:id/no-show', roleMiddleware('teacher', 'admin'), controller.setLessonNoShow);
workspaceRouter.patch('/lessons/:id', roleMiddleware('teacher', 'admin'), controller.updateLesson);
workspaceRouter.delete('/lessons/:id', roleMiddleware('teacher', 'admin'), controller.deleteLesson);
// Абонементы заводит и отмечает оплаченными учитель; ученик видит свой баланс в workspace.
workspaceRouter.post('/packages', roleMiddleware('teacher', 'admin'), controller.createPackage);
// Запись на курс со страницы курса; новые ученики записываются сразу при регистрации.
workspaceRouter.post('/purchases', roleMiddleware('student'), controller.purchasePackage);
// Пробный урок со скидкой для уже зарегистрированного ученика; новые ученики записываются при регистрации.
workspaceRouter.post('/trial', roleMiddleware('student'), controller.bookTrial);
workspaceRouter.patch('/packages/:id/paid', roleMiddleware('teacher', 'admin'), controller.markPackagePaid);
workspaceRouter.patch('/packages/:id/finish', roleMiddleware('teacher', 'admin'), controller.finishPackage);
workspaceRouter.patch('/packages/:id', roleMiddleware('teacher', 'admin'), controller.updatePackage);
workspaceRouter.delete('/packages/:id', roleMiddleware('teacher', 'admin'), controller.deletePackage);
// Авторизация выполняется до разбора multipart, чтобы посторонние не могли загружать файлы.
workspaceRouter.post('/homework', roleMiddleware('teacher', 'admin'), homeworkUpload.single('attachment'), controller.assignHomework);
// Учитель исправляет отправленное задание; новый файл заменяет прежний.
workspaceRouter.patch('/homework/:id', roleMiddleware('teacher', 'admin'), homeworkUpload.single('attachment'), controller.updateHomework);
// Материалы: отдельно от домашних заданий, без ответа и проверки.
workspaceRouter.post('/materials', roleMiddleware('teacher', 'admin'), homeworkUpload.single('attachment'), controller.shareMaterial);
// Переименовать материал и/или заменить файл (для группы — во всех копиях).
workspaceRouter.patch('/materials/:id', roleMiddleware('teacher', 'admin'), homeworkUpload.single('attachment'), controller.updateMaterial);
workspaceRouter.delete('/materials/:id', roleMiddleware('teacher', 'admin'), controller.deleteMaterial);
workspaceRouter.get('/materials/:id/attachments/:attachmentId', controller.downloadMaterialAttachment);
workspaceRouter.post('/materials/:id/attachments/:attachmentId/link', controller.createMaterialLink);
workspaceRouter.get('/homework/:id/attachments/:attachmentId', controller.downloadHomeworkAttachment);
workspaceRouter.post('/homework/:id/attachments/:attachmentId/link', controller.createAttachmentLink);
// Ответ ученика: текст и/или файл (готовый документ, фото страниц тетради).
workspaceRouter.post('/homework/:id/submit', roleMiddleware('student'), homeworkUpload.single('attachment'), controller.submitHomework);
workspaceRouter.post('/homework/:id/review', roleMiddleware('teacher', 'admin'), controller.reviewHomework);
workspaceRouter.patch('/notifications/read-all', controller.readAllNotifications);
workspaceRouter.patch('/notifications/:id/read', controller.readNotification);
workspaceRouter.delete('/notifications', controller.dismissAllNotifications);
workspaceRouter.delete('/notifications/:id', controller.dismissNotification);
