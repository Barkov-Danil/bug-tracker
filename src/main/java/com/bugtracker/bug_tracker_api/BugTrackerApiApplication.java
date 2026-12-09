package com.bugtracker.bug_tracker_api;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

// сейчас отключен FlyWay(миграции)
// сейчас отключен Spring Security (файл config/SecurityConfig)
// убрать способы загрузки с диаграмм
// добавить refresh токен
@SpringBootApplication
public class BugTrackerApiApplication {

	public static void main(String[] args) {
		SpringApplication.run(BugTrackerApiApplication.class, args);
	}

}
