import { Request, Response } from "express";
import getAuthUser from "../../utils/getAuthUser";
import sendResponse from "../../utils/sendResponse";
import { eventService } from "./event.service";

const createEvent = async (req: Request, res: Response): Promise<void> => {
  const user = getAuthUser(req);
  const event = await eventService.createEvent(req.body, user.id);

  sendResponse(res, 201, "Event created successfully", event);
};

const getAllEvents = async (req: Request, res: Response): Promise<void> => {
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  const events = await eventService.getAllEvents(search);

  sendResponse(res, 200, "Events retrieved successfully", events);
};

const getEventById = async (req: Request, res: Response): Promise<void> => {
  const event = await eventService.getEventById(Number(req.params.id));

  sendResponse(res, 200, "Event retrieved successfully", event);
};

const updateEvent = async (req: Request, res: Response): Promise<void> => {
  const user = getAuthUser(req);
  const event = await eventService.updateEvent(Number(req.params.id), req.body, user.id);

  sendResponse(res, 200, "Event updated successfully", event);
};

const deleteEvent = async (req: Request, res: Response): Promise<void> => {
  const user = getAuthUser(req);
  await eventService.deleteEvent(Number(req.params.id), user.id);

  sendResponse(res, 200, "Event deleted successfully", null);
};

export const eventController = {
  createEvent,
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent,
};
