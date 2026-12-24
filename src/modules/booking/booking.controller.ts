import { Request, Response } from "express";
import getAuthUser from "../../utils/getAuthUser";
import sendResponse from "../../utils/sendResponse";
import { bookingService } from "./booking.service";

const createBooking = async (req: Request, res: Response): Promise<void> => {
  const user = getAuthUser(req);
  const booking = await bookingService.createBooking(req.body, user.id);

  sendResponse(res, 201, "Tickets booked successfully", booking);
};

const getUserBookings = async (req: Request, res: Response): Promise<void> => {
  const user = getAuthUser(req);
  const bookings = await bookingService.getUserBookings(user.id);

  sendResponse(res, 200, "Bookings retrieved successfully", bookings);
};

const cancelBooking = async (req: Request, res: Response): Promise<void> => {
  const user = getAuthUser(req);
  const booking = await bookingService.cancelBooking(Number(req.params.id), user.id);

  sendResponse(res, 200, "Booking cancelled successfully", booking);
};

export const bookingController = { createBooking, getUserBookings, cancelBooking };
